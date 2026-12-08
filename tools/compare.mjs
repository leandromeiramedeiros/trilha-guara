// Uso: node tools/compare.mjs <id>
// Compara o gabarito do autor (data/topics/<id>.json) com a resolução cega (work/verif/<id>.json).
// Formato esperado de work/verif/<id>.json:
//   { "questoes": [{ "id": "m03-q1", "resposta": 0..4 | -1, "confianca": "alta|media|baixa", "problema": "" }],
//     "quizzes":  [{ "id": "m03-l1#3", "resposta": 0..n | -1, "problema": "" }] }
// "resposta" é o índice na ordem do arquivo CEGO; -1 = nenhuma ou mais de uma correta.
import { existsSync } from 'node:fs';
import { P, readJ, writeJ, topicFile, perm, strip } from './lib.mjs';

const id = process.argv[2];
if (!id) { console.error('uso: node tools/compare.mjs <id>'); process.exit(2); }
const t = readJ(topicFile(id));
const vf = P('work', 'verif', id + '.json');
if (!existsSync(vf)) { console.error('falta ' + vf); process.exit(2); }
const v = readJ(vf);
const vq = Object.fromEntries((v.questoes || []).map(x => [x.id, x]));
const vz = Object.fromEntries((v.quizzes || []).map(x => [x.id, x]));
const diff = [];
let ok = 0, missing = 0;
for (const q of t.questoes) {
  const r = vq[q.id];
  if (!r) { missing++; diff.push({ id: q.id, tipo: 'sem-resolucao' }); continue; }
  const p = perm(5, q.id + '|blind');
  const orig = r.resposta >= 0 && r.resposta <= 4 ? p[r.resposta] : -1;
  const agree = orig === q.correta;
  if (agree && !r.problema) { ok++; continue; }
  diff.push({
    id: q.id, tipo: agree ? 'concorda-mas-aponta-problema' : 'DIVERGE',
    enunciado: strip(q.enunciado).slice(0, 400),
    gabaritoAutor: strip(q.alternativas[q.correta]),
    respostaVerificador: orig < 0 ? '(nenhuma/mais de uma correta)' : strip(q.alternativas[orig]),
    confianca: r.confianca || '', problema: r.problema || '',
  });
}
for (const l of t.licoes) l.telas.forEach((s, i) => {
  if (s.t !== 'quiz') return;
  const k = `${l.id}#${i}`, r = vz[k];
  if (!r) return;
  if (r.resposta === s.correta && !r.problema) return;
  diff.push({ id: k, tipo: r.resposta === s.correta ? 'quiz-concorda-mas-aponta-problema' : 'QUIZ-DIVERGE', enunciado: strip(s.pergunta).slice(0, 300), gabaritoAutor: strip(s.alternativas[s.correta]), respostaVerificador: r.resposta >= 0 ? strip(s.alternativas[r.resposta] || '?') : '(nenhuma/mais de uma)', problema: r.problema || '' });
});
writeJ(P('work', 'diff', id + '.json'), diff);
console.log(`${id}: ${ok}/${t.questoes.length} questões confirmadas pela resolução cega; ${diff.length} itens a arbitrar (${missing} sem resolução). Detalhes: work/diff/${id}.json`);
for (const d of diff) console.log(`- [${d.tipo}] ${d.id}: autor="${(d.gabaritoAutor || '').slice(0, 70)}" | verificador="${(d.respostaVerificador || '').slice(0, 70)}"${d.problema ? ' | problema: ' + d.problema.slice(0, 160) : ''}`);
