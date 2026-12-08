// Uso: node tools/lint-svg.mjs <id> | --all
// Lint geométrico de TODAS as figuras do tópico: as do campo "fig" e as embutidas no texto
// (html, enunciado, passos, resposta, pergunta, explicação, flashcards, textos-base).
// Sai com código 1 se houver problema.
import { P, readJ, topicFile, listTopicIds } from './lib.mjs';
import { lintFig } from './validate.mjs';

const arg = process.argv[2];
if (!arg) { console.error('uso: node tools/lint-svg.mjs <id> | --all'); process.exit(2); }
const DUP = /<[a-zA-Z]+\b[^>]*?\s([a-zA-Z-]+)\s*=\s*"[^"]*"[^>]*?\s\1\s*=\s*"/;
export function figuras(t) {
  const out = [];
  const scan = (str, where) => { let k = 0; for (const m of String(str || '').matchAll(/<svg[\s\S]*?<\/svg>/gi)) out.push({ where: where + (k++ ? `(${k})` : ''), svg: m[0] }); };
  for (const l of t.licoes) l.telas.forEach((s, i) => {
    const w = `${l.id}#${i}`;
    scan(s.fig, w + ' fig'); scan(s.html, w + ' html'); scan(s.enunciado, w + ' enunciado'); (s.passos || []).forEach((p, pi) => scan(p, `${w} passos[${pi}]`));
    scan(s.resposta, w + ' resposta'); scan(s.pergunta, w + ' pergunta'); scan(s.explicacao, w + ' explicacao'); (s.alternativas || []).forEach((a, ai) => scan(a, `${w} alternativas[${ai}]`));
  });
  for (const q of t.questoes) { scan(q.enunciado, q.id + ' enunciado'); scan(q.explicacao, q.id + ' explicacao'); (q.alternativas || []).forEach((a, ai) => scan(a, `${q.id} alternativas[${ai}]`)); }
  for (const c of t.flashcards) { scan(c.frente, c.id + ' frente'); scan(c.verso, c.id + ' verso'); }
  for (const x of t.textos || []) scan(x.html, x.id);
  return out;
}
let bad = 0, total = 0;
for (const id of arg === '--all' ? listTopicIds() : [arg]) {
  const figs = figuras(readJ(topicFile(id)));
  const rows = [];
  for (const f of figs) { const p = lintFig(f.svg); if (DUP.test(f.svg)) p.push('atributo repetido no mesmo elemento'); if (p.length) rows.push(`  ${f.where}: ${p.join(' | ')}`); }
  total += figs.length; bad += rows.length;
  if (arg !== '--all' || rows.length) console.log(`${id}: ${figs.length} figuras, ${rows.length} com problema`);
  if (arg !== '--all') rows.forEach(r => console.log(r));
}
if (arg === '--all') console.log(`total: ${total} figuras, ${bad} com problema`);
process.exit(bad ? 1 : 0);
