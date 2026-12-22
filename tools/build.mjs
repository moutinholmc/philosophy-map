// Build docs/index.html: one self-contained page (styles, data and app inlined).
// Usage: node tools/build.mjs   (no dependencies)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { validate } from './validate.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

const { errors, warnings, data } = validate(root);
warnings.forEach(w => console.warn('warning:', w));
if (errors.length) { errors.forEach(e => console.error('error:', e)); process.exit(1); }

const json = JSON.stringify(data).replace(/<\//g, '<\\/').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
let html = read('src/index.html');
const put = (marker, text) => { if (!html.includes(marker)) throw new Error('missing ' + marker); html = html.split(marker).join(text); };
put('<!--STYLES-->', read('src/styles.css'));
put('<!--DATA-->', 'window.PM_DATA = ' + json + ';');
put('<!--APP-->', read('src/app.js'));
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/index.html'), html);
console.log(`built docs/index.html (${(html.length / 1024).toFixed(0)} KB): ${data.nodes.length} nodes, ${data.edges.length} connections, version ${data.meta.version}`);
