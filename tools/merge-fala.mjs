// Uso:
//   node tools/merge-fala.mjs --check <id>   -> valida work/fala/<id>.json contra o tópico, sem gravar
//   node tools/merge-fala.mjs <id>           -> incorpora narração, pontos, figuras e mapa em data/topics/<id>.json
// Formato de work/fala/<id>.json:
//   { "telas": { "m03-l1#0": { "fala": "...", "pontos": ["..",".."], "fig": "<svg ...>" },
//                "m03-l1#1": { "fala": "...", "falaPassos": ["..",".."], "falaResposta": "..." },   (exemplo)
//                "m03-l1#2": { "fala": "...", "falaResposta": "..." } },                             (quiz)
//     "mapa": { "centro": "...", "ramos": [ { "titulo": "...", "itens": ["..",".."] } ] } }
// A chave é <id da lição>#<índice da tela, começando em 0>.
import { existsSync, writeFileSync, renameSync } from 'node:fs';
import { P, readJ, topicFile } from './lib.mjs';
import { validateObj } from './validate.mjs';

const check = process.argv[2] === '--check';
const id = process.argv[check ? 3 : 2];
if (!id) { console.error('uso: node tools/merge-fala.mjs [--check] <id>'); process.exit(2); }
const f = P('work', 'fala', id + '.json');
if (!existsSync(f)) { console.error('falta ' + f); process.exit(2); }
const t = readJ(topicFile(id)), patch = readJ(f);
const FIELDS = ['fala', 'falaPassos', 'falaResposta', 'pontos', 'fig'];
const errs = [];
let n = 0, total = 0;
for (const l of t.licoes) l.telas.forEach((s, i) => {
  total++;
  const p = (patch.telas || {})[`${l.id}#${i}`];
  if (!p) { errs.push(`falta narração para ${l.id}#${i} (${s.t}: ${s.titulo || ''})`); return; }
  for (const k of Object.keys(p)) if (!FIELDS.includes(k)) errs.push(`${l.id}#${i}: campo desconhecido "${k}"`);
  for (const k of FIELDS) if (p[k] != null) s[k] = p[k];
  n++;
});
for (const k of Object.keys(patch.telas || {})) { const [lid, idx] = k.split('#'); const l = t.licoes.find(x => x.id === lid); if (!l || !l.telas[Number(idx)]) errs.push(`chave inexistente: ${k}`); }
if (patch.mapa) t.mapa = patch.mapa; else errs.push('falta "mapa"');
const v = validateObj(id, t);
const rel = m => /fala|pontos|\.fig|mapa|narração/.test(m);
const e = errs.concat(v.errs.filter(rel)), w = v.warns.filter(rel);
const figs = t.licoes.flatMap(l => l.telas).filter(s => s.fig || /<svg/i.test(s.html || '')).length;
console.log(`${id}: narração em ${n}/${total} telas, ${figs} telas com figura, mapa ${t.mapa ? 'ok' : 'ausente'} -> ${e.length ? 'ERRO' : 'OK'}`);
e.forEach(m => console.log('  ERRO  ' + m)); w.forEach(m => console.log('  aviso ' + m));
if (e.length) process.exit(1);
if (!check) { const tmp = topicFile(id) + '.tmp' + process.pid; writeFileSync(tmp, JSON.stringify(t, null, 1) + '\n', 'utf8'); renameSync(tmp, topicFile(id)); console.log('  gravado em data/topics/' + id + '.json'); }
