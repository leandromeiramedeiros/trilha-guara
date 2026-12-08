// Uso: node tools/split-licoes.mjs <id>
// Aulas com mais de 8 telas são divididas em duas (corte logo após um quiz perto do meio),
// para manter sprints de 3 a 5 minutos. Renumera os ids das aulas (l1..ln). Rode ANTES da narração.
import { writeFileSync, renameSync } from 'node:fs';
import { readJ, topicFile } from './lib.mjs';
import { validateObj } from './validate.mjs';

const id = process.argv[2];
if (!id) { console.error('uso: node tools/split-licoes.mjs <id>'); process.exit(2); }
const t = readJ(topicFile(id));
if (t.licoes.some(l => l.telas.some(s => s.fala != null))) { console.log(`${id}: já tem narração; não divido (as chaves da narração dependem dos ids).`); process.exit(0); }
const ok = part => part.length >= 4 && part.some(s => s.t === 'quiz') && (t.materia !== 'mat' || part.filter(s => s.t === 'exemplo').length >= 2);
const mins = n => Math.max(3, Math.min(6, Math.round(n * 0.6)));
const out = [];
let split = 0;
for (const l of t.licoes) {
  const n = l.telas.length;
  if (n <= 8) { out.push(l); continue; }
  // candidatos: qualquer ponto que deixe pelo menos 4 telas de cada lado; prefere o meio e, em empate, cortar logo após um quiz
  const cuts = Array.from({ length: n - 7 }, (_, k) => k + 4).sort((a, b) => (Math.abs(a - n / 2) - Math.abs(b - n / 2)) || ((l.telas[b - 1].t === 'quiz') - (l.telas[a - 1].t === 'quiz')));
  const c = cuts.find(k => ok(l.telas.slice(0, k)) && ok(l.telas.slice(k)));
  if (!c) { out.push(l); console.log(`  ${l.id}: ${n} telas, sem ponto de corte válido; mantida`); continue; }
  out.push({ ...l, titulo: `${l.titulo} (1/2)`, min: mins(c), telas: l.telas.slice(0, c) }, { ...l, titulo: `${l.titulo} (2/2)`, min: mins(n - c), telas: l.telas.slice(c) });
  split++;
}
out.forEach((l, i) => { l.id = `${id}-l${i + 1}`; if (!(l.min >= 3 && l.min <= 6)) l.min = mins(l.telas.length); });
t.licoes = out;
const { errs } = validateObj(id, t);
const struct = errs.filter(e => /^licao\[/.test(e));
if (struct.length) { console.log(`${id}: divisão geraria erros; nada gravado`); struct.forEach(e => console.log('  ' + e)); process.exit(1); }
const tmp = topicFile(id) + '.tmp' + process.pid;
writeFileSync(tmp, JSON.stringify(t, null, 1) + '\n', 'utf8'); renameSync(tmp, topicFile(id));
console.log(`${id}: ${split} aula(s) dividida(s); agora ${out.length} aulas: ${out.map(l => `${l.id}(${l.telas.length})`).join(' ')}`);
