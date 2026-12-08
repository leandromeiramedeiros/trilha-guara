// Uso: node tools/blind.mjs <id>
// Gera work/blind/<id>.json: questões SEM gabarito e SEM explicação, com alternativas embaralhadas,
// para resolução independente. Não imprime nada do gabarito.
import { P, readJ, writeJ, topicFile, perm } from './lib.mjs';

const id = process.argv[2];
if (!id) { console.error('uso: node tools/blind.mjs <id>'); process.exit(2); }
const t = readJ(topicFile(id));
const out = {
  id, titulo: t.titulo,
  instrucao: 'Resolva cada questão de forma independente. "alternativas" está numerada de 0 a 4 nesta ordem.',
  questoes: t.questoes.map(q => { const p = perm(5, q.id + '|blind'); return { id: q.id, enunciado: q.enunciado, alternativas: p.map(k => q.alternativas[k]) }; }),
  quizzes: t.licoes.flatMap(l => l.telas.map((s, i) => s.t === 'quiz' ? { id: `${l.id}#${i}`, pergunta: s.pergunta, alternativas: s.alternativas } : null).filter(Boolean)),
};
writeJ(P('work', 'blind', id + '.json'), out);
console.log(`work/blind/${id}.json: ${out.questoes.length} questões, ${out.quizzes.length} quizzes de lição`);
