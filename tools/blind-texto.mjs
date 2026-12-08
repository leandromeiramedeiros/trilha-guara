// Uso: node tools/blind-texto.mjs <id>            gera work/blind-texto/<id>.json
//      node tools/blind-texto.mjs --compare <id>  compara work/verif-texto/<id>.json com o gabarito
// Resolução cega das questões que dependem de texto-base (o blind.mjs comum não leva os textos).
// Formato de work/verif-texto/<id>.json:
//   { "questoes": [{ "id": "p01-q10", "resposta": 0..4 | -1, "confianca": "alta|media|baixa", "problema": "" }] }
// "resposta" é o índice na ordem do arquivo cego; -1 = nenhuma ou mais de uma alternativa defensável.
import { existsSync } from 'node:fs';
import { P, readJ, writeJ, topicFile, perm, strip } from './lib.mjs';

const cmp = process.argv[2] === '--compare';
const id = process.argv[cmp ? 3 : 2];
if (!id) { console.error('uso: node tools/blind-texto.mjs [--compare] <id>'); process.exit(2); }
const t = readJ(topicFile(id));
const qs = t.questoes.filter(q => q.texto);
const p = q => perm(5, q.id + '|blind-texto');

if (!cmp) {
  const usados = new Set(qs.map(q => q.texto));
  writeJ(P('work', 'blind-texto', id + '.json'), {
    id, titulo: t.titulo,
    instrucao: 'Leia o texto indicado em "texto" e resolva cada questão de forma independente. "alternativas" está numerada de 0 a 4 nesta ordem.',
    textos: (t.textos || []).filter(x => usados.has(x.id)).map(x => ({ id: x.id, titulo: x.titulo, autoria: x.autoria, texto: x.html })),
    questoes: qs.map(q => ({ id: q.id, texto: q.texto, enunciado: q.enunciado, alternativas: p(q).map(k => q.alternativas[k]) })),
  });
  console.log(`work/blind-texto/${id}.json: ${qs.length} questões com texto-base`);
} else {
  const vf = P('work', 'verif-texto', id + '.json');
  if (!existsSync(vf)) { console.error('falta ' + vf); process.exit(2); }
  const v = Object.fromEntries((readJ(vf).questoes || []).map(x => [x.id, x]));
  const diff = []; let ok = 0;
  for (const q of qs) {
    const r = v[q.id];
    if (!r) { diff.push({ id: q.id, tipo: 'sem-resolucao' }); continue; }
    const orig = r.resposta >= 0 && r.resposta <= 4 ? p(q)[r.resposta] : -1;
    const agree = orig === q.correta;
    if (agree && !r.problema) { ok++; continue; }
    diff.push({ id: q.id, tipo: agree ? 'concorda-mas-aponta-problema' : 'DIVERGE', texto: q.texto, enunciado: strip(q.enunciado).slice(0, 400),
      gabaritoAutor: strip(q.alternativas[q.correta]), respostaVerificador: orig < 0 ? '(nenhuma/mais de uma defensável)' : strip(q.alternativas[orig]),
      confianca: r.confianca || '', problema: r.problema || '' });
  }
  writeJ(P('work', 'diff-texto', id + '.json'), diff);
  console.log(`${id}: ${ok}/${qs.length} confirmadas; ${diff.filter(d => d.tipo === 'DIVERGE').length} divergem; ${diff.filter(d => d.tipo === 'concorda-mas-aponta-problema').length} com ressalva -> work/diff-texto/${id}.json`);
}
