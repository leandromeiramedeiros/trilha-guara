// Provas reais comentadas.
//   node tools/check-prova.mjs <arquivo work/provas/<slug>.<parte>.json>   -> valida uma parte
//   node tools/check-prova.mjs --merge                                      -> junta as partes em data/provas/<slug>.json + data/provas/index.json
// Parte: { "slug": "...", "parte": "pt|gerais|ce1|ce2", "questoes": [ { "n": 26, "materia": "pt|mat|info|ce|outra", "topico": "ce11",
//          "gabarito": "C", "minha": "C", "divergente": false, "anulada": false, "resolucao": "<html>", "dica": "frase curta" } ] }
import { readdirSync, existsSync } from 'node:fs';
import { P, readJ, writeJ, strip } from './lib.mjs';
import { checkHtml } from './validate.mjs';

const plano = readJ(P('data', 'plano.json'));
const TOP = new Set(plano.topicos.map(t => t.id).concat(['ce99', 'm99', 'p99', 'i99', 'x99']));
function check(j, file) {
  const errs = [], warns = [], E = m => errs.push(m), W = m => warns.push(m);
  if (!j.slug || !j.parte || !Array.isArray(j.questoes) || !j.questoes.length) { E('estrutura: precisa de slug, parte e questoes[]'); return { errs, warns }; }
  const seen = new Set();
  for (const q of j.questoes) {
    const w = `q${q.n}`;
    if (!Number.isInteger(q.n) || q.n < 1 || q.n > 100) E(`${w}: n inválido`);
    if (seen.has(q.n)) E(`${w}: número repetido`); seen.add(q.n);
    if (!['pt', 'mat', 'info', 'ce', 'outra'].includes(q.materia)) E(`${w}: materia inválida`);
    if (!TOP.has(q.topico)) E(`${w}: topico "${q.topico}" desconhecido (use um id do plano ou ce99/m99/p99/i99/x99)`);
    if (!q.anulada && !/^[A-E]$/.test(q.gabarito || '')) E(`${w}: gabarito deve ser A-E (ou marque anulada: true)`);
    if (q.minha != null && !/^[A-E]$|^\?$/.test(q.minha)) E(`${w}: "minha" deve ser A-E ou "?"`);
    if (q.minha && q.gabarito && q.minha !== q.gabarito && q.minha !== '?' && !q.divergente && !q.anulada) W(`${w}: sua resposta (${q.minha}) difere do gabarito (${q.gabarito}) e divergente=false: confirme que a resolução explica o gabarito oficial`);
    checkHtml(q.resolucao, `${w}.resolucao`, E, W);
    const n = strip(q.resolucao || '').split(/\s+/).length;
    if (n < 30) E(`${w}: resolução curta demais (${n} palavras)`);
    if (n > 260) W(`${w}: resolução longa (${n} palavras)`);
    if (q.dica && strip(q.dica).length > 140) E(`${w}: dica com mais de 140 caracteres`);
  }
  return { errs, warns };
}

if (process.argv[2] === '--merge') {
  const dir = P('work', 'provas');
  const files = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')) : [];
  const by = {};
  for (const f of files) { const j = readJ(P('work', 'provas', f)); const { errs } = check(j, f); if (errs.length) { console.log(`ignorado ${f}: ${errs.length} erro(s)`); continue; } (by[j.slug] = by[j.slug] || []).push(j); }
  const meta = Object.fromEntries((plano.provasOficiais || []).filter(p => p.slug).map(p => [p.slug, p]));
  const index = [], porTopico = {};
  for (const [slug, parts] of Object.entries(by)) {
    const m = meta[slug]; if (!m) { console.log(`sem metadados em plano.provasOficiais para ${slug}`); continue; }
    const have = new Set(parts.map(p => p.parte));
    if (!['pt', 'gerais', 'ce1', 'ce2'].every(k => have.has(k))) { console.log(`${slug}: incompleta (${[...have].sort().join(', ')}); fica fora do app até ter as 4 partes`); continue; }
    const qs = {}; for (const p of parts) for (const q of p.questoes) qs[q.n] = q;
    const questoes = Object.values(qs).sort((a, b) => a.n - b.n);
    const div = questoes.filter(q => q.divergente).length;
    writeJ(P('data', 'provas', slug + '.json'), { slug, titulo: m.titulo, prova: m.prova, gabarito: m.gabarito, questoes });
    for (const q of questoes) if (q.dica && q.topico && !/99$/.test(q.topico)) (porTopico[q.topico] = porTopico[q.topico] || []).push({ slug, prova: m.titulo, n: q.n, dica: q.dica });
    index.push({ slug, titulo: m.titulo, n: questoes.length, max: Math.max(...questoes.map(q => q.n)), partes: parts.map(p => p.parte).sort() });
    console.log(`${slug}: ${questoes.length} questões comentadas (${parts.map(p => p.parte).sort().join(', ')}), ${div} divergência(s) com o gabarito oficial`);
  }
  index.sort((a, b) => b.slug.localeCompare(a.slug));
  writeJ(P('data', 'provas', 'index.json'), index);
  for (const k of Object.keys(porTopico)) porTopico[k].sort((a, b) => b.slug.localeCompare(a.slug) || a.n - b.n);
  writeJ(P('data', 'provas', 'por-topico.json'), porTopico);
  console.log('por-topico: ' + Object.entries(porTopico).sort((a, b) => b[1].length - a[1].length).slice(0, 8).map(([k, v]) => `${k}=${v.length}`).join(' '));
  console.log(`index: ${index.length} prova(s)`);
} else {
  const f = process.argv[2];
  if (!f || !existsSync(f)) { console.error('uso: node tools/check-prova.mjs <arquivo> | --merge'); process.exit(2); }
  const j = readJ(f);
  const { errs, warns } = check(j, f);
  console.log(`${f}: ${(j.questoes || []).length} questões -> ${errs.length ? 'ERRO' : 'OK'}`);
  errs.forEach(m => console.log('  ERRO  ' + m)); warns.forEach(m => console.log('  aviso ' + m));
  process.exit(errs.length ? 1 : 0);
}
