// Uso:
//   node tools/merge-visual.mjs --check <id>   -> valida work/visual/<id>.json contra o tópico, sem gravar
//   node tools/merge-visual.mjs <id>           -> incorpora palavras-chave, figuras e mapa em data/topics/<id>.json
// Camada visual do tópico (sem narração). Formato de work/visual/<id>.json:
//   { "telas": { "ce01-l1#0": { "pontos": ["..",".."], "fig": "<svg viewBox=...>...</svg>" },   (conceito/dica: pontos obrigatório, fig opcional)
//                "ce01-l1#2": { "fig": "<svg ...>" } },                                          (exemplo: só fig, opcional)
//     "mapa": { "centro": "...", "ramos": [ { "titulo": "...", "itens": ["..",".."] } ] } }
// A chave é <id da lição>#<índice da tela, começando em 0>.
import { existsSync, writeFileSync, renameSync } from 'node:fs';
import { P, readJ, topicFile } from './lib.mjs';
import { validateObj, lintFig } from './validate.mjs';

const check = process.argv[2] === '--check';
const id = process.argv[check ? 3 : 2];
if (!id) { console.error('uso: node tools/merge-visual.mjs [--check] <id>'); process.exit(2); }
const f = P('work', 'visual', id + '.json');
if (!existsSync(f)) { console.error('falta ' + f); process.exit(2); }
const t = readJ(topicFile(id)), patch = readJ(f);
const errs = [];
let nFig = 0, nConc = 0, nConcFig = 0;
for (const l of t.licoes) l.telas.forEach((s, i) => {
  const k = `${l.id}#${i}`, p = (patch.telas || {})[k];
  const conc = s.t === 'conceito' || s.t === 'dica';
  if (conc) nConc++;
  if (!p) { if (conc) errs.push(`falta "pontos" para ${k} (${s.t}: ${s.titulo || ''})`); if (conc && /<svg/i.test(s.html || '')) nConcFig++; return; }
  for (const key of Object.keys(p)) if (!['pontos', 'fig'].includes(key)) errs.push(`${k}: campo não permitido "${key}" (só pontos e fig)`);
  if (s.t === 'quiz' && (p.pontos || p.fig)) errs.push(`${k}: tela de quiz não recebe pontos nem fig`);
  if (conc && !p.pontos) errs.push(`${k}: tela ${s.t} precisa de "pontos"`);
  if (!conc && p.pontos) errs.push(`${k}: "pontos" só em tela conceito ou dica`);
  if (p.pontos) s.pontos = p.pontos;
  if (p.fig) {
    if (/<svg/i.test(s.html || s.enunciado || '')) errs.push(`${k}: a tela já tem figura no texto; não acrescente outra`);
    s.fig = p.fig; nFig++;
    for (const m of lintFig(p.fig)) errs.push(`${k}.fig: ${m}`);
  }
  if (conc && (p.fig || /<svg/i.test(s.html || ''))) nConcFig++;
});
for (const k of Object.keys(patch.telas || {})) { const [lid, idx] = k.split('#'); const l = t.licoes.find(x => x.id === lid); if (!l || !l.telas[Number(idx)]) errs.push(`chave inexistente: ${k}`); }
if (patch.mapa) t.mapa = patch.mapa; else errs.push('falta "mapa"');
const v = validateObj(id, t);
const rel = m => /pontos|\.fig|mapa/.test(m);
const e = errs.concat(v.errs.filter(rel));
const warns = [];
if (nConc && nConcFig / nConc < 0.4) warns.push(`só ${nConcFig} de ${nConc} telas de conceito/dica têm figura (alvo: pelo menos metade)`);
console.log(`${id}: ${nFig} figuras novas, ${nConcFig}/${nConc} telas de conceito com figura, mapa ${t.mapa ? 'ok' : 'ausente'} -> ${e.length ? 'ERRO' : 'OK'}`);
e.forEach(m => console.log('  ERRO  ' + m)); warns.forEach(m => console.log('  aviso ' + m));
if (e.length) process.exit(1);
if (!check) {
  const all = validateObj(id, t).errs;
  if (all.length) { console.log('  tópico não validaria depois do merge; nada gravado:'); all.forEach(m => console.log('  ERRO  ' + m)); process.exit(1); }
  const tmp = topicFile(id) + '.tmp' + process.pid; writeFileSync(tmp, JSON.stringify(t, null, 1) + '\n', 'utf8'); renameSync(tmp, topicFile(id)); console.log('  gravado em data/topics/' + id + '.json');
}
