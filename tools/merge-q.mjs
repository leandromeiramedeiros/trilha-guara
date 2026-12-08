// Uso:
//   node tools/merge-q.mjs <id>                 -> incorpora work/q/<id>.*.json (questões e textos) em data/topics/<id>.json
//   node tools/merge-q.mjs --check <arquivo> <id> -> valida um lote de questões sem gravar nada
// Formato do lote: [ {questão}, ... ]  ou  { "textos": [...], "questoes": [...] }
import { readdirSync, existsSync, renameSync, mkdirSync, writeFileSync } from 'node:fs';
import { P, readJ, topicFile } from './lib.mjs';
import { validateObj } from './validate.mjs';

const args = process.argv.slice(2);
const load = f => { const j = readJ(f); return Array.isArray(j) ? { textos: [], questoes: j } : { textos: j.textos || [], questoes: j.questoes || [] }; };
const add = (t, part) => {
  t.questoes = t.questoes || []; let nq = 0, nt = 0;
  const have = new Set(t.questoes.map(q => q.id));
  for (const q of part.questoes) if (!have.has(q.id)) { t.questoes.push(q); have.add(q.id); nq++; }
  if (part.textos.length) { t.textos = t.textos || []; const ht = new Set(t.textos.map(x => x.id)); for (const x of part.textos) if (!ht.has(x.id)) { t.textos.push(x); ht.add(x.id); nt++; } }
  return { nq, nt };
};

if (args[0] === '--check') {
  const [, file, id] = args;
  const t = readJ(topicFile(id));
  const part = load(file);
  const dup = part.questoes.filter(q => (t.questoes || []).some(x => x.id === q.id)).map(q => q.id);
  add(t, part);
  const { errs, warns } = validateObj(id, t);
  const mine = new Set(part.questoes.map(q => q.id));
  const rel = m => /^q\[/.test(m) ? [...mine].some(k => m.startsWith(`q[${k}]`)) : /^texto\[|id duplicado/.test(m);
  const e = errs.filter(rel), w = warns.filter(m => rel(m) || /mental|gabarito concentrado/.test(m));
  if (dup.length) e.push('ids já existentes no tópico: ' + dup.join(', '));
  console.log(`${file}: ${part.questoes.length} questões, ${part.textos.length} textos -> ${e.length ? 'ERRO' : 'OK'}`);
  e.forEach(m => console.log('  ERRO  ' + m)); w.forEach(m => console.log('  aviso ' + m));
  process.exit(e.length ? 1 : 0);
}

const id = args[0];
if (!id) { console.error('uso: node tools/merge-q.mjs <id>'); process.exit(2); }
const dir = P('work', 'q');
const parts = existsSync(dir) ? readdirSync(dir).filter(f => f.startsWith(id + '.') && f.endsWith('.json')).sort() : [];
if (!parts.length) { console.log(`${id}: nenhum lote pendente em work/q (nada a fazer)`); process.exit(0); }
const t = readJ(topicFile(id));
let tq = 0;
for (const f of parts) { const r = add(t, load(P('work', 'q', f))); tq += r.nq; console.log(`  ${f}: +${r.nq} questões, +${r.nt} textos`); }
t.questoes.sort((a, b) => Number(a.id.split('-q')[1]) - Number(b.id.split('-q')[1]));
const tmp = topicFile(id) + '.tmp' + process.pid;
writeFileSync(tmp, JSON.stringify(t, null, 1) + '\n', 'utf8'); renameSync(tmp, topicFile(id));
mkdirSync(P('work', 'q', 'merged'), { recursive: true });
for (const f of parts) { try { renameSync(P('work', 'q', f), P('work', 'q', 'merged', f)); } catch (e) { /* outro processo já moveu */ } }
console.log(`${id}: ${tq} questões incorporadas; total ${t.questoes.length}`);
