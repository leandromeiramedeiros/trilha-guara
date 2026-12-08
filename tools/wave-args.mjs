// Uso: node tools/wave-args.mjs <id> [<id> ...]   -> imprime o JSON de args para o workflow de conteúdo
import { P, readJ } from './lib.mjs';
const plano = readJ(P('data', 'plano.json'));
const byId = Object.fromEntries(plano.topicos.map(t => [t.id, t]));
// os focos de cada lote são expandidos dentro do script do workflow ('one:N' | 'two:N' | 'three:N')
const out = process.argv.slice(2).map(id => {
  const t = byId[id]; if (!t) throw new Error('id desconhecido ' + id);
  const base = { id, materia: t.materia, titulo: t.titulo };
  if (t.materia === 'mat') return { ...base, nLicoes: 4, nFlash: 14, lotes: 'two:20' };
  if (t.materia === 'ce' && t.peso >= 2.2) return { ...base, nLicoes: 6, nFlash: 30, lotes: 'three:16' };
  if (t.materia === 'ce') return t.peso >= 0.9 ? { ...base, nLicoes: 4, nFlash: 24, lotes: 'two:18' } : { ...base, nLicoes: 3, nFlash: 18, lotes: 'one:24' };
  if (t.materia === 'pt') return id === 'p01' ? { ...base, nLicoes: 4, nFlash: 10, lotes: 'two:15' } : { ...base, nLicoes: 3, nFlash: 16, lotes: 'two:13' };
  return { ...base, nLicoes: id === 'i03' ? 3 : 2, nFlash: 20, lotes: 'one:18' };
});
console.log(JSON.stringify({ topics: out }));
