
'use strict';
// Philosophy Map. Data: window.PM_DATA, built from data/*.json by tools/build.mjs.
const D = window.PM_DATA;
const nodes = D.nodes.map(n => Object.assign({}, n));
const edges = D.edges.map(e => [e.s, e.t, e.rel]);
// connections with a note: bridges to the mind-and-AI arm (dashed gold) and other annotated links
const edgeInfo = {}; D.edges.forEach(e => { if (e.note) edgeInfo[e.s + '|' + e.t] = e; });
const noteKey = (a, b) => edgeInfo[a + '|' + b] || edgeInfo[b + '|' + a] || null;
const bridgeKey = (a, b) => { const e = noteKey(a, b); return e && e.bridge ? e : null; };
const CRIT = new Set(D.meta.critical);

const nodeMap = {}; nodes.forEach(n => { nodeMap[n.id] = n; n.x = 0; n.y = 0; });
const periods = [...new Set(nodes.filter(n=>n.period).map(n=>n.period))];
const domains = [...new Set(nodes.map(n=>n.domain))];

// Colors
const C = {
  constellation: {
    bg: '#080c18',
    philosopher: {fill:'#b994ff',glow:'rgba(185,148,255,.4)',labelFill:'#d8ccf8'},
    concept:     {fill:'#5ed6e8',glow:'rgba(94,214,232,.35)',labelFill:'#b8eaf0'},
    question:    {fill:'#75d6a1',glow:'rgba(117,214,161,.35)',labelFill:'#b8ecd0'},
    school:      {fill:'#ffad66',glow:'rgba(255,173,102,.35)',labelFill:'#ffd9b8'},
    book:        {fill:'#f2c76e',glow:'rgba(242,199,110,.4)',labelFill:'#f8e3b0'},
    work:        {fill:'#ff8fb1',glow:'rgba(255,143,177,.38)',labelFill:'#ffd0de'},
    crit: '#ff7f91', bridge: '#f2c76e',
    line: '#283050', lineHi: '#5060a0', selected: '#ffffff',
    rPhil: 16, rOther: 12, glowR: 22, labelSize: 11, labelSizePhil: 12, font: '600', fontPhil: '700',
  },
  clean: {
    bg: '#101014',
    philosopher: {fill:'#c9a84c',glow:'rgba(201,168,76,.15)',labelFill:'#b8b0a0'},
    concept:     {fill:'#7b9db8',glow:'rgba(123,157,184,.1)',labelFill:'#8a98a8'},
    question:    {fill:'#7aab82',glow:'rgba(122,171,130,.1)',labelFill:'#8aaa90'},
    school:      {fill:'#b98a5e',glow:'rgba(185,138,94,.1)',labelFill:'#a89a88'},
    book:        {fill:'#c9a84c',glow:'rgba(201,168,76,.12)',labelFill:'#b8b0a0'},
    work:        {fill:'#c47f92',glow:'rgba(196,127,146,.12)',labelFill:'#c4a8b0'},
    crit: '#a8606a', bridge: '#a87412',
    line: '#1e2234', lineHi: '#3a4260', selected: '#ffffff',
    rPhil: 13, rOther: 9, glowR: 0, labelSize: 10, labelSizePhil: 11, font: '500', fontPhil: '600',
  }
};
let visualMode = 'constellation';

// ── SIDEBAR ──
const pf = document.getElementById('periodFilters');
periods.forEach(p => { const b = document.createElement('button'); b.className='fbtn'; b.dataset.period=p; b.textContent=p; pf.appendChild(b); });
const traditions = [...new Set(nodes.map(n => n.tradition || 'Western'))];
const tf = document.getElementById('tradFilters');
traditions.forEach(t => { const b = document.createElement('button'); b.className='fbtn'; b.dataset.trad=t; b.textContent=t; tf.appendChild(b); });
const df = document.getElementById('domainFilters');
domains.forEach(d => { const b = document.createElement('button'); b.className='fbtn'; b.dataset.domain=d; b.textContent=d; df.appendChild(b); });

let activeType='all', activePeriod=null, activeDomain=null, activeTrad=null, selectedId=null, neighbors=null, relHL=null;

document.getElementById('typeFilters').addEventListener('click', e => {
  const btn=e.target.closest('.fbtn'); if(!btn) return;
  document.querySelectorAll('#typeFilters .fbtn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active'); activeType=btn.dataset.type; neighbors=null; relHL=null; selectedId=null;
  if (activeType==='all') { activePeriod=null; activeDomain=null; activeTrad=null; selectedId=null; neighbors=null; relHL=null; document.querySelectorAll('#periodFilters .fbtn, #domainFilters .fbtn, #tradFilters .fbtn').forEach(b=>b.classList.remove('active')); }
  draw(); if (activeType==='all') setTimeout(fitAll, 50);
});
document.getElementById('periodFilters').addEventListener('click', e => {
  const btn=e.target.closest('.fbtn'); if(!btn) return;
  neighbors=null; relHL=null; selectedId=null;
  activePeriod = activePeriod===btn.dataset.period ? null : btn.dataset.period;
  document.querySelectorAll('#periodFilters .fbtn').forEach(b=>b.classList.toggle('active',b.dataset.period===activePeriod)); draw();
});
document.getElementById('tradFilters').addEventListener('click', e => {
  const btn=e.target.closest('.fbtn'); if(!btn) return;
  neighbors=null; relHL=null; selectedId=null;
  activeTrad = activeTrad===btn.dataset.trad ? null : btn.dataset.trad;
  document.querySelectorAll('#tradFilters .fbtn').forEach(b=>b.classList.toggle('active',b.dataset.trad===activeTrad)); draw();
  if (activeTrad && activeTrad !== 'Western') fitTo(nodes.filter(n => (n.tradition || 'Western') === activeTrad));
});
document.getElementById('domainFilters').addEventListener('click', e => {
  const btn=e.target.closest('.fbtn'); if(!btn) return;
  neighbors=null; relHL=null; selectedId=null;
  activeDomain = activeDomain===btn.dataset.domain ? null : btn.dataset.domain;
  document.querySelectorAll('#domainFilters .fbtn').forEach(b=>b.classList.toggle('active',b.dataset.domain===activeDomain)); draw();
});

function isVisible(n) {
  if (activeType!=='all' && n.type!==activeType) return false;
  if (activePeriod && n.period!==activePeriod) return false;
  if (activeDomain && n.domain!==activeDomain) return false;
  if (activeTrad && (n.tradition || 'Western')!==activeTrad) return false;
  return true;
}

// ── MODE SWITCH ──
document.querySelectorAll('.mode-btn').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.mode-btn').forEach(x=>x.classList.remove('active'));
  b.classList.add('active'); visualMode = b.dataset.mode; draw();
}));

// ── CANVAS + D3 ──
const canvas = document.getElementById('graphCanvas');
const ctx = canvas.getContext('2d');
let W, H, transform = d3.zoomIdentity;

const simLinks = edges.filter(e => nodeMap[e[0]] && nodeMap[e[1]]).map(e => ({source:e[0], target:e[1], label:e[2]}));

const simulation = d3.forceSimulation(nodes)
  .force('link', d3.forceLink(simLinks).id(d=>d.id).distance(100).strength(0.25))
  .force('charge', d3.forceManyBody().strength(-380))
  .force('center', d3.forceCenter(0,0))
  .force('collision', d3.forceCollide().radius(30))
  .force('x', d3.forceX(0).strength(0.03))
  .force('y', d3.forceY(0).strength(0.03))
  .on('tick', draw);

function resize() {
  const r = canvas.parentElement.getBoundingClientRect();
  W = r.width; const strip = document.getElementById('tlStrip'); H = Math.max(220, r.height - (strip ? strip.offsetHeight + 44 : 0));
  canvas.width = W * devicePixelRatio; canvas.height = H * devicePixelRatio;
  canvas.style.width = W+'px'; canvas.style.height = H+'px';
  draw();
}
window.addEventListener('resize', resize);

function draw() {
  if (!W) return;
  const s = C[visualMode];
  ctx.save();
  ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle = s.bg; ctx.fillRect(0,0,W,H);
  ctx.translate(transform.x, transform.y);
  ctx.scale(transform.k, transform.k);

  // edges
  simLinks.forEach(l => {
    const sn = nodeMap[l.source.id||l.source], tn = nodeMap[l.target.id||l.target];
    if (!sn || !tn) return;
    const vis = sn && tn && isVisible(sn) && isVisible(tn);
    const onRel = !!relHL && relHL.edges.has(edgeKey(l.source.id, l.target.id));
    const touches = onRel || (!relHL && selectedId && (l.source.id===selectedId || l.target.id===selectedId));
    const crit = CRIT.has(l.label);
    const bridge = !!bridgeKey(sn.id, tn.id);
    ctx.globalAlpha = !vis ? 0.04 : (relHL ? (onRel ? 0.95 : 0.04) : selectedId ? (touches ? 0.9 : 0.05) : (bridge ? 0.6 : 0.35));
    const col = bridge ? s.bridge : crit ? s.crit : (touches ? s.lineHi : s.line);
    ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.lineWidth = touches ? 1.6 : (crit || bridge ? 1.1 : 0.8);
    if (bridge) ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(l.source.x, l.source.y); ctx.lineTo(l.target.x, l.target.y); ctx.stroke();
    ctx.setLineDash([]);
    // arrowhead at target
    const rT = (tn.type==='philosopher' ? s.rPhil : s.rOther) + 4;
    const ang = Math.atan2(l.target.y - l.source.y, l.target.x - l.source.x);
    const ax = l.target.x - Math.cos(ang)*rT, ay = l.target.y - Math.sin(ang)*rT;
    ctx.beginPath(); ctx.moveTo(ax, ay);
    ctx.lineTo(ax - 7*Math.cos(ang-0.4), ay - 7*Math.sin(ang-0.4));
    ctx.lineTo(ax - 7*Math.cos(ang+0.4), ay - 7*Math.sin(ang+0.4));
    ctx.closePath(); ctx.fill();
    // relation label on selected edges
    if (touches && vis) {
      ctx.globalAlpha = 0.95; ctx.font = '500 9px Inter, system-ui'; ctx.textAlign = 'center';
      ctx.fillStyle = bridge ? s.bridge : crit ? s.crit : '#8f9bc0';
      ctx.fillText(l.label, (l.source.x + l.target.x)/2, (l.source.y + l.target.y)/2 - 4);
    }
  });

  // nodes
  nodes.forEach(n => {
    const vis = isVisible(n);
    const sc = s[n.type] || s.philosopher;
    const r = n.type==='philosopher' ? s.rPhil : s.rOther;
    const dim = relHL ? !relHL.nodes.has(n.id) : (neighbors && !neighbors.has(n.id));
    ctx.globalAlpha = vis ? (dim ? 0.16 : 1) : 0.06;

    // glow
    if (s.glowR > 0 && vis && !dim) {
      ctx.shadowBlur = s.glowR;
      ctx.shadowColor = sc.glow;
    } else {
      ctx.shadowBlur = 0;
    }

    ctx.fillStyle = sc.fill;
    ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, Math.PI*2); ctx.fill();
    ctx.shadowBlur = 0;

    if (relHL && relHL.ends.has(n.id) && vis) {
      ctx.strokeStyle = '#f2c76e'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(n.x, n.y, r+7, 0, Math.PI*2); ctx.stroke();
    }

    // selection ring
    if (n.id === selectedId) {
      ctx.strokeStyle = s.selected; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(n.x, n.y, r+3, 0, Math.PI*2); ctx.stroke();
    }

    // label
    if (vis && !dim) {
      const fs = n.type==='philosopher' ? s.labelSizePhil : s.labelSize;
      const fw = n.type==='philosopher' ? s.fontPhil : s.font;
      ctx.fillStyle = sc.labelFill;
      ctx.font = fw + ' ' + fs + 'px Inter, system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(n.name, n.x, n.y + r + fs + 3);
    }
  });

  ctx.restore();
}

// ── ZOOM ──
const zoomBehavior = d3.zoom().scaleExtent([0.25, 3.5]).on('zoom', e => { transform = e.transform; draw(); });
d3.select(canvas).call(zoomBehavior);

// ── DRAG ──
function findNode(mx, my) {
  const pt = transform.invert([mx, my]);
  let best = null, bestD = Infinity;
  nodes.forEach(n => {
    const d = Math.hypot(n.x - pt[0], n.y - pt[1]);
    const r = n.type==='philosopher' ? 20 : 16;
    if (d < r && d < bestD) { bestD = d; best = n; }
  });
  return best;
}

let dragNode = null;
d3.select(canvas).call(d3.drag()
  .subject(e => findNode(e.x, e.y))
  .on('start', e => {
    if (!e.subject) return;
    dragNode = e.subject;
    if (!e.active) simulation.alphaTarget(0.3).restart();
    dragNode.fx = dragNode.x; dragNode.fy = dragNode.y;
  })
  .on('drag', e => {
    if (!dragNode) return;
    const pt = transform.invert([e.sourceEvent.offsetX, e.sourceEvent.offsetY]);
    dragNode.fx = pt[0]; dragNode.fy = pt[1];
  })
  .on('end', e => {
    if (!e.active) simulation.alphaTarget(0);
    if (dragNode) { dragNode.fx = null; dragNode.fy = null; }
    dragNode = null;
  })
);

// ── CLICK ──
canvas.addEventListener('click', e => {
  const r = canvas.getBoundingClientRect();
  const n = findNode(e.clientX - r.left, e.clientY - r.top);
  if (n) selectNode(n.id);
  else if (selectedId) { selectedId = null; neighbors = null; draw(); }
});

// ── FOCUS ON NODE ──
function focusNode(id) {
  const n = nodeMap[id]; if (!n) return;
  const scale = 1.4;
  const tx = W/2 - n.x * scale;
  const ty = (window.innerWidth <= 900 ? H * 0.26 : H / 2) - n.y * scale;  // keep the node above the details sheet on phones
  d3.select(canvas).transition().duration(600).call(
    zoomBehavior.transform, d3.zoomIdentity.translate(tx, ty).scale(scale)
  );
}

function selectNode(id) {
  selectedId = id;
  if (relHL && !relHL.nodes.has(id)) relHL = null;
  neighbors = new Set([id]);
  edges.forEach(e => { if (e[0]===id) neighbors.add(e[1]); if (e[1]===id) neighbors.add(e[0]); });
  const n = nodeMap[id]; if (!n) return;
  focusNode(id);
  draw();

  const conns = edges.filter(e => e[0]===id || e[1]===id);
  const connNodes = conns.map(e => {
    const oid = e[0]===id ? e[1] : e[0];
    return { node: nodeMap[oid], label: e[2], dir: e[0]===id ? '→' : '←', br: noteKey(e[0], e[1]) };
  }).filter(c => c.node);

  document.getElementById('detailContent').innerHTML = `
    ${relHL && lastRelation ? '<button class="cbtn" id="relBack" style="margin-bottom:10px">Back to relation</button><br>' : ''}
    <span class="detail-badge">${n.type}${n.period?' · '+n.period:''} · ${n.domain}${n.tradition?' · '+n.tradition:''}</span>
    <div class="detail-title">${n.name}</div>
    ${n.ref ? `<span class="ref">${n.ref}</span>` : ''}
    <div class="detail-desc">${n.desc}</div>
    ${deepCard(n.id)}${profileHTML(n)}
    ${n.de ? `<div class="slabel">Terms</div><div class="terms"><span class="k">DE</span><span class="gl-de">${n.de}</span>${n.en?`<span class="k">EN</span><span>${n.en}</span>`:''}</div>` : ''}
    ${n.concepts?.length ? `<div class="slabel">Key concepts</div><div class="tag-list">${n.concepts.map(c=>`<span class="tag">${c}</span>`).join('')}</div>` : ''}
    ${n.questions?.length ? `<div class="slabel">Questions</div><div class="tag-list">${n.questions.map(q=>`<span class="tag">${q}</span>`).join('')}</div>` : ''}
    <div class="slabel">Connections (${connNodes.length})</div>
    ${connNodes.map(c=>`<div class="conn-item${c.br ? (c.br.bridge ? ' bridge' : ' noted') : ''}" data-id="${c.node.id}">${c.dir} <b>${c.node.name}</b> <span style="color:#5a6380">· ${c.label}</span>${c.br ? `<span class="br-note">${c.br.note}</span>` : ''}</div>`).join('')}
    ${sourcesHTML(n)}
    <div class="hint-box">${n.type==='question'
      ? 'Trace which philosophers address this question differently and why their answers conflict.'
      : n.type==='concept'
      ? 'Understand which philosopher introduced this, what problem it solves, and who challenges it.'
      : 'Map this thinker: who influenced them, what problem they address, and who responds.'
    }</div>
  `;
  document.querySelectorAll('.conn-item').forEach(el =>
    el.addEventListener('click', () => selectNode(el.dataset.id))
  );
  const rb = document.getElementById('relBack'); if (rb) rb.addEventListener('click', renderRelation);
  document.querySelectorAll('.dd-open').forEach(el =>
    el.addEventListener('click', () => showDeep(el.dataset.deep))
  );
  closeOverlay();
}

// ── SEARCH ──
const searchInput = document.getElementById('searchInput');
const searchResultsEl = document.getElementById('searchResults');
searchInput.addEventListener('input', () => {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) { searchResultsEl.style.display='none'; return; }
  const parts = searchInput.value.split(/[+,;]/).map(x => x.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const res = parts.slice(0, 5).map(pt => ({ q: pt, id: candidatesFor(pt)[0] }));
    searchResultsEl.innerHTML = `<div class="sr-item sr-rel"><span class="sr-dot" style="background:#f2c76e"></span><span class="sr-name">Relate</span><span class="sr-meta">${res.map(r => r.id ? esc(nodeMap[r.id].name) : esc(r.q) + ' (no match)').join(' + ')}</span></div><div class="sr-empty">Press Enter to relate. You can change the matches in the Relate panel.</div>`;
    searchResultsEl.style.display = 'block';
    searchResultsEl.querySelector('.sr-rel').addEventListener('click', relateFromSearch);
    return;
  }
  const colorMap = {philosopher:'#b994ff',concept:'#5ed6e8',question:'#75d6a1',school:'#ffad66',book:'#f2c76e',work:'#ff8fb1'};
  const results = nodes.filter(n => {
    const h = [n.name, n.desc, n.domain, n.period||'', n.ref||'', n.de||'', n.en||'', ...(n.works||[]), ...(n.concepts||[]), ...(n.questions||[])].join(' ').toLowerCase();
    return h.includes(q);
  }).slice(0, 12);
  searchResultsEl.innerHTML = results.length
    ? results.map(n => `<div class="sr-item" data-id="${n.id}"><span class="sr-dot" style="background:${colorMap[n.type]}"></span><span class="sr-name">${n.name}</span><span class="sr-meta">${n.type} · ${n.domain}</span></div>`).join('')
    : '<div class="sr-empty">No results</div>';
  searchResultsEl.style.display = 'block';
  searchResultsEl.querySelectorAll('.sr-item').forEach(el => el.addEventListener('click', () => {
    selectNode(el.dataset.id);
    searchInput.value = ''; searchResultsEl.style.display = 'none';
  }));
});
searchInput.addEventListener('keydown', e => {
  if (e.key === 'Escape') { searchInput.value=''; searchResultsEl.style.display='none'; }
  if (e.key === 'Enter') {
    if (searchInput.value.split(/[+,;]/).map(x => x.trim()).filter(Boolean).length >= 2) { relateFromSearch(); return; }
    const q = searchInput.value.trim().toLowerCase();
    const hit = nodes.find(n => n.name.toLowerCase().includes(q));
    if (hit) { selectNode(hit.id); searchInput.value=''; searchResultsEl.style.display='none'; }
  }
});
document.addEventListener('click', e => { if (!e.target.closest('.search-wrap')) searchResultsEl.style.display='none'; });

// ── CONTROLS ──
document.getElementById('resetBtn').addEventListener('click', () => {
  activeType='all'; activePeriod=null; activeDomain=null; activeTrad=null; selectedId=null; neighbors=null; relHL=null;
  document.querySelectorAll('.fbtn').forEach(b=>b.classList.remove('active'));
  document.querySelector('[data-type="all"]').classList.add('active');
  d3.select(canvas).transition().duration(500).call(zoomBehavior.transform, d3.zoomIdentity);
});

document.getElementById('fitBtn').addEventListener('click', fitAll);
function fitAll() {
  let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
  const pool = nodes.filter(isVisible).length ? nodes.filter(isVisible) : nodes;
  pool.forEach(n => { minX=Math.min(minX,n.x); maxX=Math.max(maxX,n.x); minY=Math.min(minY,n.y); maxY=Math.max(maxY,n.y); });
  const pad = 120, bw = maxX-minX+pad, bh = maxY-minY+pad;
  const top = 0, HH = H - top;
  const scale = Math.min(W/bw, HH/bh, 2) * 0.85;
  const cx = (minX+maxX)/2, cy = (minY+maxY)/2;
  const tx = W/2 - cx*scale, ty = top + HH/2 - cy*scale;
  d3.select(canvas).transition().duration(700).call(zoomBehavior.transform, d3.zoomIdentity.translate(tx,ty).scale(scale));
}
setTimeout(fitAll, 2500);

// ── PATHWAYS ──
function closeOverlay() { const o = document.getElementById('overlay'); o.style.display='none'; o.classList.remove('wide'); }
function showPathway(title, steps) {
  const ol = document.getElementById('overlay');
  ol.innerHTML = `<button class="overlay-close" onclick="this.parentElement.style.display='none'">×</button>
    <div class="overlay-title">${title}</div>
    ${steps.map((s,i)=>`<div class="path-step" data-id="${s.id}"><span class="stype">${s.type}</span><strong>${s.label}</strong><small>${s.note}</small></div>${i<steps.length-1?'<div class="parrow">↓</div>':''}`).join('')}`;
  ol.style.display='block';
  ol.querySelectorAll('.path-step').forEach(el=>el.addEventListener('click',()=>selectNode(el.dataset.id)));
}
function showTimeline() {
  const ol = document.getElementById('overlay');
  const ps = ['Ancient','Medieval','Early Modern','Enlightenment','German Idealism','19th–20th C.'];
  ol.innerHTML = `<button class="overlay-close" onclick="this.parentElement.style.display='none'">×</button>
    <div class="overlay-title">Timeline</div>
    ${ps.map(p=>{const pn=nodes.filter(n=>n.period===p);return pn.length?`<div class="tl-row"><span class="tl-period">${p}</span><div class="tl-nodes">${pn.map(n=>`<button class="tl-node" data-id="${n.id}">${n.name}</button>`).join('')}</div></div>`:''}).join('')}`;
  ol.style.display='block';
  ol.querySelectorAll('.tl-node').forEach(el=>el.addEventListener('click',()=>selectNode(el.dataset.id)));
}

document.getElementById('pathTimeline').addEventListener('click', showTimeline);

// ── READING GUIDES + GLOSSARY ──
const guideA = D.guides.kantA;
const guideB = D.guides.kantB;
const glossary = D.glossary;

function showGuide(title, intro, items) {
  const ol = document.getElementById('overlay');
  ol.innerHTML = `<button class="overlay-close" onclick="this.parentElement.style.display='none'">×</button>
    <div class="overlay-title">${title}</div><div class="gl-hint">${intro}</div>
    ${items.map(s => `<div class="path-step" data-id="${s.id}"><span class="ref">${s.ref}</span><strong>${s.title}</strong><small>${s.gist}</small></div>`).join('<div class="parrow">↓</div>')}`;
  ol.style.display = 'block';
  ol.querySelectorAll('.path-step').forEach(el => el.addEventListener('click', () => selectNode(el.dataset.id)));
}
function showGlossary(which) {
  const wit = which === 'wit', rows = glossary.filter(g => wit ? g.c === 'wit' : g.c !== 'wit');
  const ol = document.getElementById('overlay');
  ol.classList.add('wide');
  ol.innerHTML = `<button class="overlay-close" onclick="this.parentElement.style.display='none'">×</button>
    <div class="overlay-title">${wit ? 'Glossary: Wittgenstein' : 'Glossary: Kant'}</div>
    <div class="gl-hint">${wit ? 'Wittgenstein wrote in German. English renderings differ between translations (Ogden and Ramsey; Pears and McGuinness; Anscombe); the German is the reference. Rows with a reference open the node.' : 'Kant wrote in German. English renderings differ between translations, so the German is given as the reference. Rows with a reference open the node.'}</div>
    <div style="overflow-x:auto"><table class="gl-table"><thead><tr><th>German</th><th>English</th><th>Where</th></tr></thead><tbody>
    ${rows.map(g => `<tr class="${g.id ? 'link' : ''}" data-id="${g.id||''}"><td class="gl-de">${g.de}</td><td>${g.en}${g.note ? `<span class="gl-note">${g.note}</span>` : ''}</td><td><span class="ref" style="margin:0">${g.ref||''}</span></td></tr>`).join('')}
    </tbody></table></div>`;
  ol.style.display = 'block';
  ol.querySelectorAll('tr.link').forEach(el => el.addEventListener('click', () => selectNode(el.dataset.id)));
}
document.querySelector('.sidebar').addEventListener('click', () => document.getElementById('overlay').classList.remove('wide'), true);
document.getElementById('guideA').addEventListener('click', () => showGuide('Reading guide: A preface (1781)', 'References follow the A/B page numbers printed in the margin of most editions. Boundaries between sections are approximate.', guideA));
document.getElementById('guideB').addEventListener('click', () => showGuide('Reading guide: B preface (1787)', 'References follow the A/B page numbers printed in the margin of most editions. Boundaries between sections are approximate.', guideB));
document.getElementById('glossaryBtn').addEventListener('click', showGlossary);

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function esc(t) { return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

// ── DEEP DIVES ──
const deepAlias = D.deep.alias;

const deep = D.deep.entries;

function deepFor(id) { return deep[id] ? id : (deepAlias[id] && deep[deepAlias[id]] ? deepAlias[id] : null); }
function deepCard(id) {
  const k = deepFor(id); if (!k) return '';
  const d = deep[k];
  return `<div class="dd-card"><b>Go deeper: ${d.title}</b><span>${d.lead}</span><button class="cbtn dd-open" data-deep="${k}">Open</button></div>`;
}
function showDeep(k) {
  const d = deep[k]; if (!d) return;
  const ol = document.getElementById('overlay');
  ol.classList.add('wide');
  ol.innerHTML = `<button class="overlay-close" id="ddClose">×</button>
    <div class="overlay-title">${d.title}</div>
    <div class="dd">${d.html}
      <div class="dd-src"><b>${d.whereLabel || 'Where in the Critique'}:</b> ${d.where}<br><b>Further reading:</b> ${d.reading.map(r => `<a href="${r.u}" target="_blank" rel="noopener">${r.t}</a>`).join('; ')}</div>
    </div>
    <div class="pr-row"><button class="cbtn" id="ddNode">Show in graph</button></div>`;
  ol.style.display = 'block'; ol.scrollTop = 0;
  ol.querySelector('#ddClose').addEventListener('click', closeOverlay);
  ol.querySelector('#ddNode').addEventListener('click', () => selectNode(d.node));
  ol.querySelectorAll('.dd-link').forEach(a => a.addEventListener('click', () => showDeep(a.dataset.deep)));
}
document.querySelectorAll('.dd-side').forEach(b => b.addEventListener('click', () => showDeep(b.dataset.deep)));

// ── RELATE IDEAS ──
let relTerms = [], lastRelation = null, sampleNS, relCtl = null;
const adj = {}; nodes.forEach(n => { adj[n.id] = []; });
edges.forEach(([a,b]) => { adj[a].push(b); adj[b].push(a); });
function edgeKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
function edgeBetween(a, b) { return edges.find(e => (e[0]===a && e[1]===b) || (e[0]===b && e[1]===a)); }

function candidatesFor(q) {
  q = q.toLowerCase().trim(); if (!q) return [];
  const wb = new RegExp('(^|[^a-zà-ÿ])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const scored = [];
  nodes.forEach(n => {
    const name = n.name.toLowerCase(); let sc = 0;
    if (name === q) sc = 100;
    else if (wb.test(name)) sc = 75;
    else if (name.includes(q)) sc = 60;
    else if ([n.de, n.en].some(x => x && x.toLowerCase().includes(q))) sc = 50;
    else if ((n.concepts || []).some(c => c.toLowerCase().includes(q))) sc = 40;
    else if ((n.domain || '').toLowerCase() === q) sc = 30;
    else if ((n.questions || []).some(c => c.toLowerCase().includes(q))) sc = 25;
    else if (n.desc.toLowerCase().includes(q)) sc = 20;
    if (!sc && glossary.some(g => g.id === n.id && [g.de, g.en].some(x => x && x.toLowerCase().includes(q)))) sc = 45;
    if (sc) { if (n.type === 'question') sc += 5; if (n.type === 'philosopher') sc += 3; scored.push([sc, n.id]); }
  });
  scored.sort((a, b) => b[0] - a[0]);
  return scored.slice(0, 8).map(x => x[1]);
}

function distFrom(dst) {
  const d = {}; nodes.forEach(n => d[n.id] = Infinity); d[dst] = 0;
  let fr = [dst];
  while (fr.length) { const nx = []; for (const u of fr) for (const v of adj[u]) if (d[v] === Infinity) { d[v] = d[u] + 1; nx.push(v); } fr = nx; }
  return d;
}
function pathsBetween(src, dst) {
  const dist = distFrom(dst); const sd = dist[src];
  if (!isFinite(sd)) return [];
  const limit = Math.min(Math.max(sd + 1, 3), 5);
  const out = [], path = [src], on = new Set([src]);
  (function dfs(u) {
    if (out.length >= 60) return;
    if (u === dst) { out.push(path.slice()); return; }
    for (const v of adj[u]) {
      if (on.has(v) || (path.length + dist[v]) > limit) continue;
      path.push(v); on.add(v); dfs(v); path.pop(); on.delete(v);
    }
  })(src);
  out.sort((a, b) => a.length - b.length);
  return out.slice(0, 6);
}

function renderChips() {
  const c = document.getElementById('relChips');
  c.innerHTML = relTerms.map((t, i) => `<div class="rel-chip"><span class="rel-q" title="${esc(t.q)}">${esc(t.q)}</span>${t.cands.length
    ? `<select data-i="${i}">${t.cands.map(id => `<option value="${id}" ${id === t.pick ? 'selected' : ''}>${esc(nodeMap[id].name)}</option>`).join('')}</select>`
    : '<span class="rel-none">no match in the graph</span>'}<button class="rel-x" data-i="${i}" aria-label="Remove">×</button></div>`).join('');
  c.querySelectorAll('select').forEach(sel => sel.addEventListener('change', () => { relTerms[+sel.dataset.i].pick = sel.value; if (relHL) runRelation(); }));
  c.querySelectorAll('.rel-x').forEach(b => b.addEventListener('click', () => { relTerms.splice(+b.dataset.i, 1); renderChips(); }));
}
function addTerms(raw) {
  raw.split(/[+,;]/).map(x => x.trim()).filter(Boolean).forEach(q => {
    if (relTerms.length >= 5) return;
    const cands = candidatesFor(q);
    relTerms.push({ q, cands, pick: cands[0] || null });
  });
  renderChips();
}

function fitTo(list) {
  if (!list.length) return;
  let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
  list.forEach(n => { minX=Math.min(minX,n.x); maxX=Math.max(maxX,n.x); minY=Math.min(minY,n.y); maxY=Math.max(maxY,n.y); });
  const bw = maxX-minX+180, bh = maxY-minY+180;
  const scale = Math.min(W/bw, H/bh, 1.6) * 0.9;
  const tx = W/2 - (minX+maxX)/2*scale, ty = H/2 - (minY+maxY)/2*scale;
  d3.select(canvas).transition().duration(700).call(zoomBehavior.transform, d3.zoomIdentity.translate(tx,ty).scale(scale));
}

function runRelation() {
  const picks = [...new Set(relTerms.filter(t => t.pick).map(t => t.pick))];
  if (picks.length < 2) {
    document.getElementById('detailContent').innerHTML = '<div class="detail-desc" style="margin-top:6px">Add at least two keywords that match something in the graph.</div>';
    return;
  }
  if (relCtl) { relCtl.abort(); relCtl = null; }
  const pairs = [], shared = new Set();
  for (let i = 0; i < picks.length; i++) for (let j = i + 1; j < picks.length; j++) {
    pairs.push({ a: picks[i], b: picks[j], list: pathsBetween(picks[i], picks[j]) });
    adj[picks[i]].filter(x => adj[picks[j]].includes(x) && !picks.includes(x)).forEach(x => shared.add(x));
  }
  const hn = new Set(picks), he = new Set();
  pairs.forEach(pr => pr.list.forEach(p => { p.forEach(id => hn.add(id)); for (let k = 0; k < p.length - 1; k++) he.add(edgeKey(p[k], p[k+1])); }));
  shared.forEach(x => { hn.add(x); picks.forEach(pk => { if (adj[pk].includes(x)) he.add(edgeKey(pk, x)); }); });
  relHL = { nodes: hn, edges: he, ends: new Set(picks) };
  selectedId = null; neighbors = null;
  lastRelation = { picks, pairs, shared: [...shared] };
  closeOverlay();
  renderRelation(); draw();
  fitTo([...hn].map(id => nodeMap[id]));
}

function chainHTML(p) {
  return p.map((id, k) => {
    let h = `<span class="rel-node" data-id="${id}">${esc(nodeMap[id].name)}</span>`;
    if (k < p.length - 1) {
      const e = edgeBetween(id, p[k+1]); const fwd = e[0] === id;
      h += ` <span class="rel-edge ${CRIT.has(e[2]) ? 'crit' : ''}">${fwd ? '—' + esc(e[2]) + '→' : '←' + esc(e[2]) + '—'}</span> `;
    }
    return h;
  }).join('');
}
function renderRelation() {
  if (!lastRelation) return;
  const { picks, pairs, shared } = lastRelation;
  if (!relHL) {
    // restore highlight when coming back from a node view
    const hn = new Set(picks), he = new Set();
    pairs.forEach(pr => pr.list.forEach(p => { p.forEach(id => hn.add(id)); for (let k = 0; k < p.length - 1; k++) he.add(edgeKey(p[k], p[k+1])); }));
    shared.forEach(x => { hn.add(x); picks.forEach(pk => { if (adj[pk].includes(x)) he.add(edgeKey(pk, x)); }); });
    relHL = { nodes: hn, edges: he, ends: new Set(picks) };
  }
  selectedId = null; neighbors = null; draw();
  const nm = id => esc(nodeMap[id].name);
  document.getElementById('detailContent').innerHTML = `
    <span class="detail-badge">relation</span>
    <div class="detail-title">${picks.map(nm).join(' + ')}</div>
    <div class="slabel">How they connect in the graph</div>
    ${pairs.map(pr => (picks.length > 2 ? `<div class="rel-pair">${nm(pr.a)} and ${nm(pr.b)}</div>` : '') +
      (pr.list.length ? pr.list.map(p => `<div class="rel-path"><span class="rel-len">${p.length - 1 === 1 ? 'direct' : (p.length - 1) + ' steps'}</span>${chainHTML(p)}</div>`).join('')
                      : '<div class="detail-desc">No connection in the graph yet.</div>')).join('')}
    ${shared.length ? `<div class="slabel">Shared connections</div><div class="tag-list">${shared.map(id => `<span class="tag rel-node" data-id="${id}">${nm(id)}</span>`).join('')}</div>` : ''}
    <div class="slabel">Explanation</div>
    <div id="relExplain"></div>`;
  document.querySelectorAll('#detailContent .rel-node').forEach(el => el.addEventListener('click', () => selectNode(el.dataset.id)));
  renderExplainArea();
}

function renderExplainArea() {
  const a = document.getElementById('relExplain'); if (!a) return;
  if (sampleNS === undefined) { a.innerHTML = '<div class="detail-desc">Checking whether explanations are available…</div>'; return; }
  if (sampleNS === null) {
    a.innerHTML = `<div class="pr-row" style="margin-top:0"><button class="cbtn" id="relCopy">Copy a prompt for any AI assistant</button></div><div id="relOut" class="rel-out"></div>`;
    a.querySelector('#relCopy').addEventListener('click', () => copyPrompt(buildPrompt(), a.querySelector('#relOut')));
    return;
  }
  a.innerHTML = `<div class="pr-row" style="margin-top:0"><button class="cbtn" id="relGo">Explain with Claude</button></div>
    <div id="relOut" class="rel-out"></div>`;
  a.querySelector('#relGo').addEventListener('click', explainRelation);
}

function stripTags(h) { return h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
function buildPrompt() {
  const { picks, pairs, shared } = lastRelation;
  const ids = [...relHL.nodes].slice(0, 22);
  const nodeLines = ids.map(id => { const n = nodeMap[id]; return `- ${n.name} [${n.type}${n.ref ? '; ' + n.ref : ''}]: ${n.desc}${n.impact ? ' Impact: ' + n.impact : ''}`; }).join('\n');
  const pathLines = pairs.flatMap(pr => pr.list.map(p => p.map((id, k) => {
    if (k === p.length - 1) return nodeMap[id].name;
    const e = edgeBetween(id, p[k+1]);
    return nodeMap[id].name + (e[0] === id ? ` --${e[2]}--> ` : ` <--${e[2]}-- `);
  }).join(''))).map(x => '- ' + x).join('\n') || '- (no connecting path in the graph)';
  const deepLines = picks.map(id => { const k = deepFor(id); return k ? `In depth on ${nodeMap[id].name}: ${stripTags(deep[k].html).slice(0, 1800)}` : ''; }).filter(Boolean).join('\n\n');
  const lang = 'English';
  return `You are a philosophy tutor helping a reader who is exploring a study map of philosophy, centred on Kant's Critique of Pure Reason and Wittgenstein.

Explain how these ideas relate: ${picks.map(id => nodeMap[id].name).join('; ')}.

Ground your answer in the excerpt from the map below (node descriptions, connecting paths with relation labels, and A/B references). You may add standard, uncontroversial scholarship to make the connection intelligible, but never invent page or section references: cite them only if they appear in the excerpt. If the graph connection is loose or only indirect, say so plainly.

Write in ${lang}: 2 or 3 short paragraphs, 170 to 260 words, plain prose, no headings, no lists, no Markdown. Lead with the most important connection. End with one precise question worth thinking about next.

EXCERPT
Connecting paths:
${pathLines}
${shared.length ? 'Shared connections: ' + shared.map(id => nodeMap[id].name).join(', ') + '\n' : ''}Nodes:
${nodeLines}
${deepLines ? '\n' + deepLines : ''}`;
}
function fmtText(t) {
  return t.trim().split(/\n\s*\n/).map(par => '<p>' + esc(par).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>') + '</p>').join('');
}
async function explainRelation() {
  const out = document.getElementById('relOut'), go = document.getElementById('relGo');
  if (!out || !go || !sampleNS) return;
  if (relCtl) { relCtl.abort(); return; }
  const ctl = new AbortController(); relCtl = ctl;
  go.textContent = 'Stop';
  out.innerHTML = '<p class="rel-wait">Thinking…</p>';
  try {
    const { text } = await sampleNS(buildPrompt(), { signal: ctl.signal, modelTier: 'default', onText: ({ text }) => { out.innerHTML = fmtText(text); } });
    out.innerHTML = fmtText(text);
  } catch (e) {
    const code = e && e.code;
    const kept = e && e.text ? fmtText(e.text) : '';
    if (code === 'cancelled') out.innerHTML = kept;
    else out.innerHTML = kept + `<p class="rel-err">${code === 'not_granted' ? 'Explanations weren’t allowed for this page. The paths above still work.'
      : code === 'rate_limited' ? 'Too many requests just now. Try again in a minute.' : 'Couldn’t get an explanation right now.'}</p>`;
  } finally {
    if (relCtl === ctl) relCtl = null;
    if (document.body.contains(go)) go.textContent = 'Explain with Claude';
  }
}

const relPanel = document.getElementById('relPanel'), relInput = document.getElementById('relInput');
function relateFromSearch() {
  const v = searchInput.value;
  relTerms = []; addTerms(v);
  searchInput.value = ''; searchResultsEl.style.display = 'none'; searchInput.blur();
  relPanel.style.display = 'block';
  runRelation();
}
document.getElementById('relToggle').addEventListener('click', () => {
  const open = relPanel.style.display === 'block';
  relPanel.style.display = open ? 'none' : 'block';
  if (!open) relInput.focus();
});
document.getElementById('relClose').addEventListener('click', () => { relPanel.style.display = 'none'; });
relInput.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const v = relInput.value.trim();
  if (v) { addTerms(v); relInput.value = ''; }
  else if (relTerms.filter(t => t.pick).length >= 2) runRelation();
});
document.getElementById('relRun').addEventListener('click', () => {
  const v = relInput.value.trim(); if (v) { addTerms(v); relInput.value = ''; }
  runRelation();
});
document.getElementById('relClear').addEventListener('click', () => {
  if (relCtl) { relCtl.abort(); relCtl = null; }
  relTerms = []; relHL = null; lastRelation = null; renderChips(); draw();
  document.getElementById('detailContent').innerHTML = '<div class="detail-desc" style="margin-top:6px">Click a node to explore.</div>';
});

(async () => {
  try { sampleNS = (window.claude && typeof window.claude.use === 'function') ? await window.claude.use('sample') : null; }
  catch (e) { sampleNS = null; }
  renderExplainArea();
})();

// ── BOOKS ──
const witLife = D.guides.witLife;
const guideTLP = D.guides.tlp;
const guidePI = D.guides.pi;
const chainTLP = D.chains.tlp.chain;
const chainPI = D.chains.pi.chain;
const witCompare = D.wittgenstein.compare;
const witSame = D.wittgenstein.same;

const books = D.books;
const maps = D.maps;

function renderMapList() {
  const el = document.getElementById('mapList'); if (!el) return;
  el.innerHTML = maps.map(m => `<button class="fbtn" data-m="${m.id}">${m.title}</button>`).join('');
  el.querySelectorAll('button').forEach(x => x.addEventListener('click', () => showMap(x.dataset.m)));
}
function mapBlock(b) { return `<div class="mp-b ${b.k || ''}" data-n="${b.node || ''}"><b>${b.t}</b>${b.s ? `<small>${b.s}</small>` : ''}</div>`; }
function mapRows(rows) { return rows.map((r, i) => `<div class="mp-row">${r.map(x => mapBlock(x)).join('')}</div>${i < rows.length - 1 ? '<div class="dd-arrow">↓</div>' : ''}`).join(''); }
function mapBody(m) {
  const arrow = '<div class="dd-arrow">↓</div>';
  let h = m.top && m.top.length ? mapRows(m.top) + arrow : '';
  if (m.cols) h += `<div class="mp-cols" style="grid-template-columns:repeat(${m.cols.length},1fr)">${m.cols.map(c => `<div class="mp-col"><div class="mp-ch ${c.k || ''}">${c.t}</div>${c.blocks.map(x => mapBlock(x)).join(arrow)}</div>`).join('')}</div>` + (m.rows.length ? arrow : '');
  return h + mapRows(m.rows);
}
function showMap(id) {
  const m = maps.find(x => x.id === id); if (!m) return;
  const ol = document.getElementById('overlay'); ol.classList.add('wide');
  const key = 'pm:mapnote:' + id;
  ol.innerHTML = `<button class="overlay-close" id="mpClose">×</button><div class="overlay-title">${m.title}</div>
    <div class="gl-hint">${m.intro || ''} Click a block to open it.</div>
    ${mapBody(m)}
    ${m.takeaway ? `<div class="dd-note idea"><span class="t">In one sentence</span>${m.takeaway}</div>` : ''}
    <div class="slabel">My notes from this session</div>
    <textarea id="mpNote" class="pr-ans" style="min-height:90px" placeholder="What did you take from this?">${esc(lsGet(key) || '')}</textarea>`;
  ol.style.display = 'block'; ol.scrollTop = 0;
  ol.querySelector('#mpClose').addEventListener('click', closeOverlay);
  ol.querySelector('#mpNote').addEventListener('input', e => lsSet(key, e.target.value));
  ol.querySelectorAll('.mp-b').forEach(b => b.addEventListener('click', () => { const n = b.dataset.n; if (!n) return; if (deep[n]) showDeep(n); else selectNode(n); }));
}

const deepQs = D.questions.items;

const DQ_CATS = D.questions.categories;
let lastDQ = null;
function showDeepQs() {
  const ol = document.getElementById('overlay'); ol.classList.add('wide');
  ol.innerHTML = `<button class="overlay-close" id="dqClose">×</button><div class="overlay-title">Deep questions</div>
    <div class="gl-hint">Questions to sit with rather than solve. Pick one to light up the philosophers, concepts and questions in the graph that speak to it.</div>` +
    DQ_CATS.map(c => `<div class="slabel">${c}</div>` + deepQs.filter(q => q.c === c).map(q => `<div class="path-step" data-q="${q.id}"><strong>${q.q}</strong><small>${q.n.map(x => nodeMap[x[0]] ? nodeMap[x[0]].name : '').filter(Boolean).slice(0, 4).join(' · ')}</small></div>`).join('')).join('');
  ol.style.display = 'block'; ol.scrollTop = 0;
  ol.querySelector('#dqClose').addEventListener('click', closeOverlay);
  ol.querySelectorAll('.path-step').forEach(el => el.addEventListener('click', () => showQuestion(el.dataset.q)));
}
function showQuestion(id) {
  const q = deepQs.find(x => x.id === id); if (!q) return;
  lastDQ = id;
  const ids = q.n.map(x => x[0]).filter(i => nodeMap[i]), set = new Set(ids), he = new Set();
  edges.forEach(e => { if (set.has(e[0]) && set.has(e[1])) he.add(edgeKey(e[0], e[1])); });
  relHL = { nodes: set, edges: he, ends: new Set(ids), q: id }; lastRelation = null; selectedId = null; neighbors = null;
  closeOverlay();
  document.getElementById('detailContent').innerHTML = `<span class="detail-badge">deep question · ${q.c}</span>
    <div class="detail-title" style="font-size:18px">${q.q}</div>
    <div class="slabel">Where it lives in the graph</div>
    ${q.n.filter(x => nodeMap[x[0]]).map(([i, t]) => `<div class="conn-item" data-id="${i}"><b>${nodeMap[i].name}</b> <span style="color:#6a7390">· ${nodeMap[i].type}</span>${t ? `<br><span class="bk-note">${t}</span>` : ''}</div>`).join('')}
    <div class="pr-row"><button class="cbtn" id="dqExplain">Explain with Claude</button></div>
    <div id="dqOut" class="rel-out"></div>
    <div class="pr-row"><button class="cbtn" id="dqList">All questions</button><button class="cbtn" id="dqRand">Another</button></div>`;
  const dc = document.getElementById('detailContent');
  dc.querySelectorAll('.conn-item').forEach(el => el.addEventListener('click', () => selectNode(el.dataset.id)));
  dc.querySelector('#dqExplain').addEventListener('click', () => explainQuestion(q));
  
  dc.querySelector('#dqList').addEventListener('click', showDeepQs);
  dc.querySelector('#dqRand').addEventListener('click', () => showQuestion(deepQs[Math.floor(Math.random() * deepQs.length)].id));
  draw(); fitTo(ids.map(i => nodeMap[i]));
}
async function explainQuestion(q) {
  const out = document.getElementById('dqOut'); if (!out) return;
  if (!sampleNS) { out.innerHTML = '<p class="rel-err">Written explanations need the page open in Claude. The positions above work anywhere.</p>'; return; }
  out.innerHTML = '<p class="rel-wait">Thinking…</p>';
  const lines = q.n.filter(x => nodeMap[x[0]]).map(([i, t]) => `- ${nodeMap[i].name}${t ? ': ' + t : ''}. ${nodeMap[i].desc}`).join('\n');
  const lang = 'English';
  const prompt = `You are a philosophy tutor for a reader exploring a study map of philosophy.\n\nQuestion: ${q.q}\n\nPositions and concepts from the map:\n${lines}\n\nWrite in ${lang}: 2 or 3 short paragraphs, 150 to 230 words, plain prose, no headings, lists or Markdown. Show how these positions disagree or build on each other, name the central disagreement, and end with one question worth thinking about. Do not invent quotations or page references.`;
  try { const { text } = await sampleNS(prompt, { modelTier: 'default', onText: ({ text }) => { out.innerHTML = fmtText(text); } }); out.innerHTML = fmtText(text); }
  catch (e) { out.innerHTML = '<p class="rel-err">Couldn’t get an explanation right now.</p>'; }
}
const _selectNode0 = selectNode;
selectNode = function (id) {
  _selectNode0(id);
  if (relHL && relHL.q) { const dc = document.getElementById('detailContent'); dc.insertAdjacentHTML('afterbegin', '<button class="cbtn" id="dqBack" style="margin-bottom:10px">Back to question</button><br>'); document.getElementById('dqBack').addEventListener('click', () => showQuestion(relHL ? relHL.q : lastDQ)); }
};
document.getElementById('dqBtn').addEventListener('click', showDeepQs);
document.getElementById('dqRandom').addEventListener('click', () => showQuestion(deepQs[Math.floor(Math.random() * deepQs.length)].id));

const chain = D.chains.kant.chain;
const core = D.chains.kant.core;
const chainSets = D.chains;
let chainKey = 'kant', chainTab = 'chain', chainSel = 0;
function chainBadge(pre) { if (pre === undefined) return ''; return pre ? '<span class="ch-badge pre">in the prefaces</span>' : '<span class="ch-badge anti">anticipated only</span>'; }
function showChain(tab, key) {
  if (key && key !== chainKey) { chainKey = key; chainSel = 0; }
  const S = chainSets[chainKey], C = S.chain;
  chainTab = tab || chainTab; if (chainTab === 'core' && !S.core) chainTab = 'chain'; if (chainSel >= C.length) chainSel = 0;
  const ol = document.getElementById('overlay'); ol.classList.add('wide');
  const tabList = [['chain', 'Chain'], S.core ? ['core', S.coreLabel] : null, ['recite', 'Rebuild']].filter(Boolean);
  const tabs = `<div class="ch-tabs">${tabList.map(([k, l]) => `<button class="cbtn ${chainTab === k ? 'active' : ''}" data-tab="${k}">${l}</button>`).join('')}${S.sib ? `<button class="cbtn" data-set="${S.sib}" style="margin-left:auto">${S.sibLabel}</button><button class="cbtn" id="chCompare">Early versus late</button>` : ''}</div>`;
  let body = '';
  if (chainTab === 'chain') {
    const st = C[chainSel];
    body = `<div class="gl-hint">${S.hint}</div>
      <div class="ch-ribbon">${C.map((c, i) => `<span class="ch-chip ${i === chainSel ? 'on' : ''} ${c.pre === false ? 'anti' : ''}" data-i="${i}">${i + 1}. ${c.label}</span>${i < C.length - 1 ? '<span class="ch-arr">→</span>' : ''}`).join('')}</div>
      <div class="ch-card"><h4>${chainSel + 1}. ${st.label}${chainBadge(st.pre)}</h4>
        <span class="ref">${st.ref}</span><div style="font-size:13.5px;line-height:1.55;color:#dfe3f6">${st.a}</div>
        <div class="ch-q"><b>Raises:</b> ${st.r}</div>
        <div class="ch-q"><b>Next:</b> ${chainSel < C.length - 1 ? C[chainSel + 1].label : 'back to 1, ' + C[0].label}</div>
        <div class="pr-row"><button class="cbtn" id="chPrev">Previous</button><button class="cbtn" id="chNext">Next</button><button class="cbtn" id="chOpen">Open node</button><button class="cbtn" id="chLight">Light up whole chain in graph</button></div></div>`;
  } else if (chainTab === 'core') {
    const core = S.core, blocks = [...new Set(core.map(c => c.blk))];
    body = `<div class="gl-hint">The hard core, grouped by what each group does in the argument. Green marks what the prefaces actually discuss; amber marks concepts they only anticipate. Click a row to open its node.</div>` +
      blocks.map(b => `<div class="slabel ch-blk">${b}</div>` + core.filter(c => c.blk === b).map(c => `<div class="ch-row" data-id="${c.node}"><span class="ch-n">${c.n}</span><b>${c.label}</b>${chainBadge(c.pre)} <span class="ref" style="display:inline;margin-left:6px">${c.ref}</span><br><span style="margin-left:22px">${c.a}</span></div>`).join('')).join('');
  } else {
    body = `<div class="gl-hint">Rebuild the chain from memory. Each row shows only the question raised by the previous link. Say the answer aloud or write it, then click to reveal.</div>
      <div id="chRec">${C.map((c, i) => `<div class="ch-row" data-i="${i}"><span class="ch-n">${i + 1}</span>${i === 0 ? `<b>${S.start}</b>` : `<span style="color:#c4ccea">${C[i - 1].r}</span>`}<div class="ch-ans ch-hide" style="margin:4px 0 0 22px"><b>${c.label}</b> <span class="ref" style="display:inline">${c.ref}</span><br>${c.a}</div></div>`).join('')}</div>
      <div class="pr-row"><button class="cbtn" id="chRevealAll">Reveal all</button><button class="cbtn" id="chHideAll">Hide all</button></div>`;
  }
  ol.innerHTML = `<button class="overlay-close" id="chClose">×</button><div class="overlay-title">${S.title}</div>` + tabs + body;
  ol.style.display = 'block'; ol.scrollTop = 0;
  ol.querySelector('#chClose').addEventListener('click', closeOverlay);
  ol.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => showChain(b.dataset.tab)));
  ol.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => showChain(chainTab, b.dataset.set)));
  ol.querySelectorAll('.ch-chip').forEach(el => el.addEventListener('click', () => { chainSel = +el.dataset.i; showChain('chain'); }));
  const q = id => ol.querySelector(id);
  if (q('#chCompare')) q('#chCompare').addEventListener('click', showWitCompare);
  if (q('#chPrev')) q('#chPrev').addEventListener('click', () => { chainSel = (chainSel + C.length - 1) % C.length; showChain('chain'); });
  if (q('#chNext')) q('#chNext').addEventListener('click', () => { chainSel = (chainSel + 1) % C.length; showChain('chain'); });
  if (q('#chOpen')) q('#chOpen').addEventListener('click', () => selectNode(C[chainSel].node));
  if (q('#chLight')) q('#chLight').addEventListener('click', lightChain);
  ol.querySelectorAll('.ch-row[data-id]').forEach(el => el.addEventListener('click', () => selectNode(el.dataset.id)));
  ol.querySelectorAll('#chRec .ch-row').forEach(el => el.addEventListener('click', () => el.querySelector('.ch-ans').classList.toggle('ch-hide')));
  if (q('#chRevealAll')) q('#chRevealAll').addEventListener('click', () => ol.querySelectorAll('.ch-ans').forEach(x => x.classList.remove('ch-hide')));
  if (q('#chHideAll')) q('#chHideAll').addEventListener('click', () => ol.querySelectorAll('.ch-ans').forEach(x => x.classList.add('ch-hide')));
}
function lightChain() {
  const S = chainSets[chainKey], C = S.chain;
  const ids = [...new Set(C.map(c => c.node).filter(i => nodeMap[i]))], set = new Set(ids), he = new Set();
  edges.forEach(e => { if (set.has(e[0]) && set.has(e[1])) he.add(edgeKey(e[0], e[1])); });
  relHL = { nodes: set, edges: he, ends: new Set([ids[0], ids[ids.length - 1]]) }; lastRelation = null; selectedId = null; neighbors = null;
  closeOverlay();
  document.getElementById('detailContent').innerHTML = `<span class="detail-badge">concept chain</span>
    <div class="detail-title" style="font-size:18px">${S.lightTitle}</div>
    <div class="slabel">Follow the chain</div>
    ${C.map((c, i) => `<div class="conn-item" data-id="${c.node}"><b>${i + 1}. ${c.label}</b><br><span class="bk-note">${c.a}</span></div>`).join('')}
    <div class="pr-row"><button class="cbtn" id="chReopen">Back to chain</button></div>`;
  const dc = document.getElementById('detailContent');
  dc.querySelectorAll('.conn-item').forEach(el => el.addEventListener('click', () => selectNode(el.dataset.id)));
  dc.querySelector('#chReopen').addEventListener('click', () => showChain('chain'));
  draw(); fitTo(ids.map(i => nodeMap[i]));
}
function showWitCompare() {
  const ol = document.getElementById('overlay'); ol.classList.add('wide');
  ol.innerHTML = `<button class="overlay-close" id="wcClose">×</button><div class="overlay-title">Wittgenstein: early versus late</div>
    <div class="gl-hint">The same questions, answered twice. Click a cell to open its node. TLP references are proposition numbers; PI references are sections.</div>
    <div style="overflow-x:auto"><table class="gl-table"><thead><tr><th>Topic</th><th>Tractatus (1921)</th><th>Investigations (1953)</th></tr></thead><tbody>
    ${witCompare.map(r => `<tr><td class="gl-de" style="font-style:normal;font-weight:600">${r.t}</td><td class="wc-cell" data-id="${r.a}">${r.e}</td><td class="wc-cell" data-id="${r.b}">${r.l}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="slabel" style="margin-top:14px">What stays the same</div>
    <ul class="wc-same">${witSame.map(x => `<li>${x}</li>`).join('')}</ul>
    <div class="pr-row"><button class="cbtn" id="wcTlp">Tractatus chain</button><button class="cbtn" id="wcPi">Investigations chain</button><button class="cbtn" id="wcWhy">Why did he change his mind?</button></div>`;
  ol.style.display = 'block'; ol.scrollTop = 0;
  ol.querySelector('#wcClose').addEventListener('click', closeOverlay);
  ol.querySelectorAll('.wc-cell').forEach(el => el.addEventListener('click', () => selectNode(el.dataset.id)));
  ol.querySelector('#wcTlp').addEventListener('click', () => showChain('chain', 'tlp'));
  ol.querySelector('#wcPi').addEventListener('click', () => showChain('chain', 'pi'));
  ol.querySelector('#wcWhy').addEventListener('click', () => showDeep('wittgenstein'));
}
document.getElementById('chainBtn').addEventListener('click', () => showChain('chain', 'kant'));
document.getElementById('coreBtn').addEventListener('click', () => showChain('core', 'kant'));
document.getElementById('reciteBtn').addEventListener('click', () => showChain('recite', 'kant'));
document.getElementById('witLife').addEventListener('click', () => showGuide('Wittgenstein: life and works, in order', 'A historical frame for the lectures: each step names the problem he was working on and where it sits in the graph. Click a step to open its node.', witLife));
document.getElementById('witGuideT').addEventListener('click', () => showGuide('Reading guide: Tractatus (1921)', 'References are proposition numbers, the same in every edition. Decimals comment on the number above them: 4.1 comments on 4, 4.11 on 4.1.', guideTLP));
document.getElementById('witGuideP').addEventListener('click', () => showGuide('Reading guide: Philosophical Investigations (1953)', 'References are section numbers (§), the same in every edition. Part II is cited by page in older editions and as PPF § in the 4th edition (2009). Watch for the interlocutor’s voice, often in quotation marks or after a dash.', guidePI));
document.getElementById('witChainT').addEventListener('click', () => showChain('chain', 'tlp'));
document.getElementById('witChainP').addEventListener('click', () => showChain('chain', 'pi'));
document.getElementById('witCompare').addEventListener('click', showWitCompare);
document.getElementById('witRecite').addEventListener('click', () => showChain('recite', 'tlp'));
document.getElementById('witGloss').addEventListener('click', () => showGlossary('wit'));

function profileHTML(n) {
  let h = '';
  if (Array.isArray(n.years) && n.years.length === 2) h += n.years[1] == null
    ? `<div class="slabel">Born</div><div class="detail-desc" style="margin-bottom:8px">${fmtY(n.years[0], n.circa)}</div>`
    : `<div class="slabel">Lived</div><div class="detail-desc" style="margin-bottom:8px">${fmtY(n.years[0], n.circa)} to ${fmtY(n.years[1], n.circa)}</div>`;
  if (Array.isArray(n.works) && n.works.length) h += `<div class="slabel">Key works</div><div class="tag-list">${n.works.map(x => `<span class="tag">${x}</span>`).join('')}</div>`;
  if (n.impact) h += `<div class="slabel">Impact</div><div class="detail-desc">${n.impact}</div>`;
  return h;
}

const TL_PTS = [[-650,0],[-300,260],[400,380],[1500,600],[1800,1250],[2030,1916]];
function tlX(y) {
  for (let i = 1; i < TL_PTS.length; i++) if (y <= TL_PTS[i][0] || i === TL_PTS.length - 1) { const [y0, x0] = TL_PTS[i-1], [y1, x1] = TL_PTS[i]; return x0 + (y - y0) / (y1 - y0) * (x1 - x0); }
}
const fmtY = (y, c) => (c ? 'c. ' : '') + (y < 0 ? (-y) + ' BCE' : String(y));
const NOW_Y = new Date().getFullYear();
let tlOpen = lsGet('pm:tl') === '1', tlFirst = true;
function renderTimeline() {
  const box = document.getElementById('tlScroll'); if (!box) return;
  const items = nodes.filter(n => Array.isArray(n.years) && n.years.length === 2 && Number.isFinite(n.years[0]))
    .map(n => { const x0 = tlX(n.years[0]), x1 = tlX(n.years[1] ?? NOW_Y); const label = n.short || n.name.split(' ').pop(); return { n, label, x0, w: Math.max(6, x1 - x0), lw: label.length * 6 + 12 }; })
    .sort((a, b) => a.x0 - b.x0);
  const lanes = [];
  items.forEach(it => { let k = lanes.findIndex(e => e <= it.x0); if (k < 0) { k = lanes.length; lanes.push(0); } lanes[k] = it.x0 + Math.max(it.w, it.lw) + 4; it.k = k; });
  const LH = 17;
  box.style.width = (tlX(2030) + 40) + 'px'; box.style.height = (lanes.length * LH + 20) + 'px';
  box.innerHTML = [-600,-400,-200,500,1000,1500,1600,1700,1800,1900,2000].map(y => `<div class="tl-tick" style="left:${tlX(y)}px"><i>${fmtY(y)}</i></div>`).join('') +
    items.map(it => `<div class="tl-b" data-id="${it.n.id}" title="${esc(it.n.name)}, ${it.n.years[1] == null ? 'born ' + fmtY(it.n.years[0], it.n.circa) : fmtY(it.n.years[0], it.n.circa) + ' to ' + fmtY(it.n.years[1], it.n.circa)}" style="left:${it.x0}px;top:${it.k * LH}px;width:${it.w}px"><span>${esc(it.label)}</span></div>`).join('');
  if (tlFirst) { tlFirst = false; document.getElementById('tlWrap').scrollLeft = Math.max(0, tlX(1724) - 260); }
  applyTl();
}
function applyTl() {
  document.getElementById('tlWrap').style.display = tlOpen ? 'block' : 'none';
  document.getElementById('tlToggle').textContent = 'Timeline ' + (tlOpen ? '▾' : '▴');
  resize();
}
function tlMark(id) {
  const box = document.getElementById('tlScroll'); if (!box) return;
  box.querySelectorAll('.tl-b').forEach(b => b.classList.toggle('sel', b.dataset.id === id));
  const b = box.querySelector('.tl-b.sel'), sc = document.getElementById('tlWrap');
  if (b && tlOpen) sc.scrollTo({ left: Math.max(0, b.offsetLeft - sc.clientWidth / 2 + 40), behavior: 'smooth' });
}
document.getElementById('tlToggle').addEventListener('click', () => { tlOpen = !tlOpen; lsSet('pm:tl', tlOpen ? '1' : '0'); applyTl(); });
document.getElementById('tlScroll').addEventListener('click', e => { const b = e.target.closest('.tl-b'); if (b) selectNode(b.dataset.id); });
const _selectNode = selectNode;
selectNode = function (id) { _selectNode(id); tlMark(id); };

const TYPES = new Set(['philosopher','concept','question','school','book']);

function bookDeep(b) {
  const hasX = b.parts.some(p => p.cpr);
  deep[b.id] = { node: b.id, whereLabel: 'How to cite', title: b.title, lead: 'Sections, how to cite it, and where each part sits in the graph.', where: (b.cite || 'see your edition'), reading: [],
    html: `<p class="lead">${b.purpose || ''}</p>
    <div class="dd-tw"><table><tr><th>Where</th><th>Section</th>${hasX ? '<th>In the Critique</th>' : ''}</tr>
    ${b.parts.map(p => `<tr><td><span class="ref" style="margin:0">${p.ref || ''}</span></td><td>${p.node && deep[p.node] ? `<b class="dd-link" data-deep="${p.node}">${p.title}</b>` : `<b>${p.title}</b>`}${p.note ? `<span class="ex">${p.note}</span>` : ''}</td>${hasX ? `<td>${p.cpr || ''}</td>` : ''}</tr>`).join('')}</table></div>
    ${(b.notes || []).length ? `<div class="dd-note idea"><span class="t">Worth knowing</span><ul>${b.notes.map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''}` };
}
function syncBooks() {
  books.forEach(bookDeep); renderMapList(); renderTimeline();
  const el = document.getElementById('bookList'); if (!el) return;
  el.innerHTML = books.map(b => `<button class="fbtn" data-b="${b.id}">${b.title}</button>`).join('');
  el.querySelectorAll('button').forEach(x => x.addEventListener('click', () => showDeep(x.dataset.b)));
}

document.getElementById('dataBtn').addEventListener('click', showData);
syncBooks();

// ── INIT ──
resize();

// ── PUBLIC VERSION: sources, bridges, routes, links, data, about, small screens ──
const REPO_URL = 'https://github.com/moutinholmc/philosophy-map';

function sourcesHTML(n) {
  const s = Array.isArray(n.sources) ? n.sources : [];
  if (!s.length) return '';
  return `<div class="slabel">Sources</div><div class="src-list">${s.map(x => x.u
    ? `<a href="${x.u}" target="_blank" rel="noopener">${esc(x.t)}</a>`
    : `<span>${esc(x.t)}</span>`).join('')}</div>`;
}

async function copyPrompt(text, out) {
  try {
    await navigator.clipboard.writeText(text);
    out.innerHTML = '<div class="detail-desc">Prompt copied. Paste it into the AI assistant you use.</div>';
  } catch (e) {
    out.innerHTML = `<div class="detail-desc">Clipboard access is blocked here. Select the text and copy it.</div><textarea class="pr-ans" style="min-height:160px">${esc(text)}</textarea>`;
  }
}

// guided routes, from data/pathways.json
(function renderRoutes() {
  const el = document.getElementById('pathList'); if (!el) return;
  el.innerHTML = D.pathways.map((p, i) => `<button class="fbtn" data-route="${i}">${esc(p.title)}</button>`).join('');
  el.querySelectorAll('[data-route]').forEach(b => b.addEventListener('click', () => {
    const p = D.pathways[+b.dataset.route];
    showPathway(p.title, p.steps.filter(s => nodeMap[s.id]));
  }));
})();

// bridges between the classic map and the mind-and-AI arm
function showBridges(kind) {
  const notes = kind === 'notes';
  const list = D.edges.filter(e => e.note && (notes ? !e.bridge : e.bridge) && nodeMap[e.s] && nodeMap[e.t]);
  const ol = document.getElementById('overlay'); ol.classList.add('wide');
  ol.innerHTML = `<button class="overlay-close" onclick="this.parentElement.style.display='none'">×</button>
    <div class="overlay-title">${notes ? 'Parallels and turning points' : 'Bridges: from the classic map to machine minds'}</div>
    <div class="gl-hint">${notes ? 'Connections that carry a note: parallels across traditions and moments where one thinker answers another. A parallel is a likeness worth comparing, not a claim of influence unless the note says so. Click a name to open it in the graph.' : 'Each bridge links a classic text to a debate about minds and machines. They are drawn as dashed gold lines. A bridge is a parallel or an influence, not a claim that the older author was writing about computers. Click a name to open it in the graph.'}</div>
    ${list.map(e => `<div class="br-item${notes ? ' noted' : ''}"><div><b class="br-n" data-id="${e.s}">${esc(nodeMap[e.s].name)}</b> <span class="br-rel">${esc(e.rel)}</span> <b class="br-n" data-id="${e.t}">${esc(nodeMap[e.t].name)}</b></div><div class="br-note">${e.note}</div></div>`).join('')}`;
  ol.style.display = 'block'; ol.scrollTop = 0;
  ol.querySelectorAll('.br-n').forEach(b => b.addEventListener('click', () => selectNode(b.dataset.id)));
}
document.getElementById('bridgesBtn').addEventListener('click', () => showBridges('bridges'));
document.getElementById('notesBtn').addEventListener('click', () => showBridges('notes'));
document.getElementById('armBtn').addEventListener('click', () => {
  const b = document.querySelector(`#domainFilters .fbtn[data-domain="Mind & AI"]`);
  if (b) b.click();
});

// data: download or copy the whole dataset
function exportData() {
  return JSON.stringify({ app: 'philosophy-map', version: D.meta.version, nodes: D.nodes, edges: D.edges, glossary: D.glossary,
    books: D.books, maps: D.maps, chains: D.chains, guides: D.guides, wittgenstein: D.wittgenstein, questions: D.questions,
    pathways: D.pathways, deep: D.deep }, null, 1);
}
function showData() {
  const ol = document.getElementById('overlay'); ol.classList.add('wide');
  ol.innerHTML = `<button class="overlay-close" onclick="this.parentElement.style.display='none'">×</button>
    <div class="overlay-title">Data</div>
    <div class="gl-hint">All content lives in plain JSON files in the <a href="${REPO_URL}/tree/main/data" target="_blank" rel="noopener">data folder of the repository</a>: nodes, connections, glossary, reading guides, concept chains, maps, routes and the in-depth pages. Text is licensed CC BY 4.0, code MIT.</div>
    <div class="pr-row" style="margin-top:0"><button class="cbtn" id="dDown">Download everything as one JSON file</button><button class="cbtn" id="dCopy">Copy JSON</button></div>
    <div id="dOut" class="pr-reveal" style="display:none"></div>`;
  ol.style.display = 'block'; ol.scrollTop = 0;
  const out = ol.querySelector('#dOut'); const say = h => { out.style.display = 'block'; out.innerHTML = h; };
  ol.querySelector('#dDown').addEventListener('click', () => {
    try {
      const url = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = 'philosophy-map-' + D.meta.version + '.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      say('Download started.');
    } catch (e) { say('Downloads are blocked in this view. Use Copy JSON, or take the files from the repository.'); }
  });
  ol.querySelector('#dCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(exportData()); say('Copied to the clipboard.'); }
    catch (e) { say('Clipboard access is blocked in this view. Take the files from the repository instead.'); }
  });
}

// about
function showAbout() {
  const ol = document.getElementById('overlay'); ol.classList.add('wide');
  ol.innerHTML = `<button class="overlay-close" onclick="this.parentElement.style.display='none'">×</button>
    <div class="overlay-title">About this map</div>
    <div class="dd">
      <p class="lead">A study map of philosophy built around one line: how Kant and Wittgenstein draw the limits of thought and language, and what those limits mean for current debates about minds and machines.</p>
      <h3>What is in it</h3>
      <ul>
        <li>${nodes.length} nodes (thinkers, concepts, questions, schools and books) and ${edges.length} labelled connections, ${D.edges.filter(e => e.bridge).length} of them bridges to the mind-and-AI debate. Mainly Western, with the Indian, Chinese and Arabic–Persian traditions in outline.</li>
        <li>Reading guides to the prefaces of the Critique of Pure Reason, the Tractatus and the Investigations; concept chains to rebuild from memory; in-depth pages; glossaries with the German.</li>
        <li>Guided routes, a timeline, visual maps of arguments, and a tool to find how two or more ideas connect.</li>
      </ul>
      <h3>How it was made</h3>
      <p>It started as a study aid for PhD coursework in philosophy at NOVA FCSH (Lisbon), on Kant’s Critique of Pure Reason and on Wittgenstein. It was built with Claude (Anthropic): the author chose the scope, structure and sources; Claude wrote most of the code and drafted most of the text. References are given as A/B pages for Kant, proposition and section numbers for Wittgenstein, and full citations elsewhere, so every claim can be checked against the text. Quotations are short; longer passages are paraphrased.</p>
      <h3>Corrections and citation</h3>
      <p>Found an error? Open an issue or a pull request in the <a href="${REPO_URL}" target="_blank" rel="noopener">repository</a>. To cite: Moutinho, L. (2026). <i>Philosophy Map</i>, version ${D.meta.version}. ${REPO_URL}</p>
      <p class="bk-note">Code: MIT licence. Text and data: CC BY 4.0.</p>
    </div>`;
  ol.style.display = 'block'; ol.scrollTop = 0;
}
document.getElementById('aboutBtn').addEventListener('click', showAbout);
document.getElementById('verTag').textContent = 'v' + D.meta.version;

// links to a node: #n=<id>
const _selectNodeLink = selectNode;
selectNode = function (id) {
  _selectNodeLink(id);
  if (nodeMap[id] && location.hash !== '#n=' + id) { try { history.replaceState(null, '', '#n=' + id); } catch (e) {} }
  if (window.innerWidth <= 900) document.querySelector('.detail').classList.add('open');
};
function openFromHash() {
  const m = /^#n=([\w-]+)$/.exec(location.hash || '');
  if (m && nodeMap[m[1]]) selectNode(m[1]);
}
window.addEventListener('hashchange', openFromHash);
setTimeout(openFromHash, 900);

// keyboard: "/" focuses search, Escape closes panels
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '');
  if (e.key === '/' && !typing) { e.preventDefault(); searchInput.focus(); }
  if (e.key === 'Escape') {
    closeOverlay();
    document.querySelector('.sidebar').classList.remove('open');
    document.querySelector('.detail').classList.remove('open');
  }
});

// small screens: the sidebar and the detail panel slide in
document.getElementById('menuBtn').addEventListener('click', () => document.querySelector('.sidebar').classList.toggle('open'));
document.getElementById('detailClose').addEventListener('click', () => document.querySelector('.detail').classList.remove('open'));
document.querySelector('.sidebar').addEventListener('click', e => {
  if (window.innerWidth <= 900 && e.target.closest('button')) document.querySelector('.sidebar').classList.remove('open');
});
