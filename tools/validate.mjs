// Check the data files for consistency. Usage: node tools/validate.mjs  (no dependencies)
// Exit code 1 on errors. Warnings do not fail the build.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const TYPES = new Set(['philosopher', 'concept', 'question', 'school', 'book']);
const FILES = ['meta', 'nodes', 'edges', 'glossary', 'deep', 'books', 'maps', 'chains', 'guides', 'wittgenstein', 'questions', 'pathways'];

export function validate(root) {
  const errors = [], warnings = [], data = {};
  for (const f of FILES) {
    const p = path.join(root, 'data', f + '.json');
    try { data[f] = JSON.parse(fs.readFileSync(p, 'utf8')); }
    catch (e) { errors.push(`data/${f}.json: ${e.message}`); }
  }
  if (errors.length) return { errors, warnings, data };
  const ids = new Set();
  const need = (cond, msg) => { if (!cond) errors.push(msg); };
  const ref = (id, where) => { if (id && !ids.has(id)) errors.push(`${where}: unknown node id "${id}"`); };

  // nodes
  for (const n of data.nodes) {
    const w = `node ${n.id || '(no id)'}`;
    need(typeof n.id === 'string' && /^[a-z0-9_]+$/.test(n.id), `${w}: id must be lower case letters, digits or _`);
    need(!ids.has(n.id), `${w}: duplicate id`);
    ids.add(n.id);
    for (const k of ['name', 'domain', 'desc']) need(typeof n[k] === 'string' && n[k].trim(), `${w}: missing ${k}`);
    need(TYPES.has(n.type), `${w}: type must be one of ${[...TYPES].join(', ')}`);
    if (n.years !== undefined) need(Array.isArray(n.years) && n.years.length === 2 && Number.isInteger(n.years[0]) && (n.years[1] === null || Number.isInteger(n.years[1])), `${w}: years must be [born, died] or [born, null]`);
    if (n.circa !== undefined) need(n.circa === true && Array.isArray(n.years), `${w}: circa must be true and needs years`);
    if (n.short !== undefined) need(typeof n.short === 'string' && n.short.trim(), `${w}: short must be a non-empty string`);
    if (n.tradition !== undefined) need(typeof n.tradition === 'string' && n.tradition.trim(), `${w}: tradition must be a non-empty string`);
    if (n.sources !== undefined) {
      need(Array.isArray(n.sources), `${w}: sources must be a list`);
      (n.sources || []).forEach((s, i) => {
        need(s && typeof s.t === 'string' && s.t.trim(), `${w}: source ${i} needs a title (t)`);
        if (s && s.u !== undefined) need(/^https:\/\//.test(s.u), `${w}: source ${i} url must start with https://`);
      });
    }
    // every claim should be checkable: a primary-text locator, works, or a source
    const sourced = n.type === 'question' || n.ref || (n.works && n.works.length) || (n.sources && n.sources.length);
    need(sourced, `${w}: needs a ref (text locator), works or sources`);
  }
  // edges
  const seen = new Set();
  data.edges.forEach((e, i) => {
    const w = `edge ${i} (${e.s} → ${e.t})`;
    ref(e.s, w); ref(e.t, w);
    need(typeof e.rel === 'string' && e.rel.trim(), `${w}: missing rel`);
    if (e.bridge) need(typeof e.note === 'string' && e.note.trim(), `${w}: a bridge needs a note`);
    const k = e.s + '|' + e.t + '|' + e.rel;
    if (seen.has(k)) warnings.push(`${w}: duplicate`);
    seen.add(k);
  });
  // everything else that points at nodes
  data.glossary.forEach((g, i) => { need(g.de && g.en, `glossary ${i}: needs de and en`); ref(g.id, `glossary ${i}`); });
  const deep = data.deep.entries;
  for (const [k, d] of Object.entries(deep)) {
    ref(d.node, `deep ${k}`);
    for (const m of (d.html || '').matchAll(/data-deep="([^"]+)"/g)) {
      const t = m[1];
      if (!deep[t] && !data.books.some(b => b.id === t)) errors.push(`deep ${k}: link to unknown page "${t}"`);
    }
    (d.reading || []).forEach((r, i) => need(/^https:\/\//.test(r.u || ''), `deep ${k}: reading ${i} url must start with https://`));
  }
  for (const [a, b] of Object.entries(data.deep.alias)) { ref(a, 'deep alias'); need(deep[b], `deep alias ${a}: unknown page ${b}`); }
  data.books.forEach(b => { ref(b.id, `book ${b.id}`); (b.parts || []).forEach((p, i) => ref(p.node, `book ${b.id} part ${i}`)); });
  const walkMap = (o, where) => {
    if (Array.isArray(o)) o.forEach((x, i) => walkMap(x, `${where}[${i}]`));
    else if (o && typeof o === 'object') { if (typeof o.node === 'string') ref(o.node, where); Object.entries(o).forEach(([k, v]) => { if (k !== 'node') walkMap(v, `${where}.${k}`); }); }
  };
  data.maps.forEach(m => walkMap(m, `map ${m.id}`));
  for (const [k, c] of Object.entries(data.chains)) {
    need(Array.isArray(c.chain) && c.chain.length, `chain ${k}: empty`);
    [...(c.chain || []), ...(c.core || [])].forEach((s, i) => { need(s.label, `chain ${k} step ${i}: missing label`); ref(s.node, `chain ${k} step ${i}`); });
  }
  for (const [k, g] of Object.entries(data.guides)) g.forEach((s, i) => ref(s.id, `guide ${k} item ${i}`));
  data.wittgenstein.compare.forEach((r, i) => { ref(r.a, `wittgenstein compare ${i}`); ref(r.b, `wittgenstein compare ${i}`); });
  data.questions.items.forEach(q => {
    need(data.questions.categories.includes(q.c), `question ${q.id}: unknown category "${q.c}"`);
    (q.n || []).forEach(([id], i) => ref(id, `question ${q.id} link ${i}`));
  });
  data.pathways.forEach(p => p.steps.forEach((s, i) => ref(s.id, `route "${p.title}" step ${i}`)));
  // English-only public data: no Portuguese term fields
  const s = JSON.stringify(data);
  if (/"pt":/.test(s)) errors.push('a "pt" field is present; the public data is English with German terms');
  return { errors, warnings, data };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { errors, warnings, data } = validate(root);
  warnings.forEach(w => console.warn('warning:', w));
  errors.forEach(e => console.error('error:', e));
  if (!errors.length) console.log(`ok: ${data.nodes.length} nodes, ${data.edges.length} connections, ${data.edges.filter(e => e.bridge).length} bridges, ${warnings.length} warnings`);
  process.exit(errors.length ? 1 : 0);
}
