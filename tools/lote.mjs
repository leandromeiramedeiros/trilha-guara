// Ampliação do banco: resolução cega de UM lote de questões novas, antes de entrar no tópico.
//   node tools/lote.mjs check <id> <k> [de ate] [--passos]   valida work/q/<id>.<k>.json (formato + faixa de ids + resolução em passos;
//                                           --passos exige <ol> em todas as questões; sem ele, só nas de calc "papel")
//   node tools/lote.mjs blind <id> <k>     gera work/blind-lote/<id>.<k>.json (sem gabarito nem explicação, alternativas embaralhadas)
//   node tools/lote.mjs compare <id> <k>   compara work/verif-lote/<id>.<k>.json com o lote -> work/diff-lote/<id>.<k>.json
// Formato de work/verif-lote/<id>.<k>.json:
//   { "questoes": [{ "id": "m05-q41", "resposta": 0..4 | -1, "confianca": "alta|media|baixa", "problema": "" }] }
// Depois da edição, quem incorpora é `node tools/merge-q.mjs <id>` (acrescenta por id; não renumera nada).
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { P, readJ, writeJ, topicFile, perm, strip } from './lib.mjs';

const [cmd, id, k, ...rest] = process.argv.slice(2).filter(x => !x.startsWith('--'));
if (!['check', 'blind', 'compare'].includes(cmd) || !id || !k) { console.error('uso: node tools/lote.mjs check|blind|compare <id> <k>'); process.exit(2); }
// lote "final": as questões já incorporadas ao tópico com número >= <de> (segunda resolução cega, depois da edição)
//   node tools/lote.mjs blind <id> final <de>   |   node tools/lote.mjs compare <id> final <de>
const f = P('work', 'q', `${id}.${k}.json`);
let j;
if (k === 'final') j = readJ(topicFile(id)).questoes.filter(q => Number(q.id.split('-q')[1]) >= Number(rest[0] || 1));
else { if (!existsSync(f)) { console.error('falta ' + f); process.exit(2); } j = readJ(f); }
const qs = Array.isArray(j) ? j : j.questoes || [], textos = Array.isArray(j) ? [] : j.textos || [];
const pm = q => perm(5, q.id + '|lote' + (k === 'final' ? '2' : ''));

if (cmd === 'check') {
  let out = '', code = 0;
  try { out = execFileSync('node', [P('tools', 'merge-q.mjs'), '--check', f, id], { encoding: 'utf8' }); } catch (e) { out = (e.stdout || '') + (e.stderr || ''); code = 1; }
  process.stdout.write(out);
  // regras da ampliação: ids dentro da faixa reservada ao lote; resolução em passos numerados
  const [de, ate] = [Number(rest[0]), Number(rest[1])], todas = process.argv.includes('--passos');
  const errs = [];
  for (const q of qs) {
    const n = Number(String(q.id).split('-q')[1]);
    if (de && ate && !(n >= de && n <= ate)) errs.push(`${q.id}: fora da faixa reservada a este lote (${id}-q${de} a ${id}-q${ate})`);
    const li = (String(q.explicacao || '').match(/<li\b/g) || []).length, ol = /<ol\b/.test(q.explicacao || '');
    if ((todas || q.calc === 'papel') && (!ol || li < 3)) errs.push(`${q.id}: a explicação deve ser uma lista numerada <ol> com pelo menos 3 passos (um por <li>), terminando no resultado`);
    if (li > 8) errs.push(`${q.id}: no máximo 8 passos`);
  }
  errs.forEach(m => console.log('  ERRO  ' + m));
  if (errs.length) code = 1;
  console.log(`ampliação ${id}.${k}: ${qs.length} questões -> ${code ? 'ERRO' : 'OK'}`);
  process.exit(code);
} else if (cmd === 'blind') {
  const usados = new Set(qs.map(q => q.texto).filter(Boolean));
  const tAll = textos.concat((readJ(topicFile(id)).textos || []));
  writeJ(P('work', 'blind-lote', `${id}.${k}.json`), {
    id, lote: k,
    instrucao: 'Resolva cada questão de forma independente. "alternativas" está numerada de 0 a 4 nesta ordem.',
    textos: tAll.filter(x => usados.has(x.id)).map(x => ({ id: x.id, titulo: x.titulo, texto: x.html })),
    questoes: qs.map(q => ({ id: q.id, ...(q.texto ? { texto: q.texto } : {}), enunciado: q.enunciado, alternativas: pm(q).map(i => q.alternativas[i]) })),
  });
  console.log(`work/blind-lote/${id}.${k}.json: ${qs.length} questões`);
} else {
  const vf = P('work', 'verif-lote', `${id}.${k}.json`);
  if (!existsSync(vf)) { console.error('falta ' + vf); process.exit(2); }
  const v = Object.fromEntries((readJ(vf).questoes || []).map(x => [x.id, x]));
  const diff = []; let ok = 0;
  for (const q of qs) {
    const r = v[q.id];
    if (!r) { diff.push({ id: q.id, tipo: 'sem-resolucao' }); continue; }
    const orig = r.resposta >= 0 && r.resposta <= 4 ? pm(q)[r.resposta] : -1, agree = orig === q.correta;
    if (agree && !r.problema) { ok++; continue; }
    diff.push({ id: q.id, tipo: agree ? 'concorda-mas-aponta-problema' : 'DIVERGE', enunciado: strip(q.enunciado).slice(0, 400), gabaritoAutor: strip(q.alternativas[q.correta]),
      respostaVerificador: orig < 0 ? '(nenhuma/mais de uma correta)' : strip(q.alternativas[orig]), confianca: r.confianca || '', problema: r.problema || '' });
  }
  writeJ(P('work', 'diff-lote', `${id}.${k}.json`), diff);
  console.log(`${id}.${k}: ${ok}/${qs.length} confirmadas; ${diff.filter(d => d.tipo === 'DIVERGE').length} divergem; ${diff.filter(d => d.tipo === 'concorda-mas-aponta-problema').length} com ressalva -> work/diff-lote/${id}.${k}.json`);
}
