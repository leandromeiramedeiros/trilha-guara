// Uso: node tools/fechar-lote.mjs <arquivo de resultado do workflow de conteúdo>
// Para cada tópico que o editor fechou e que passa no validador: grava as pendências em work/pendencias/,
// inclui o id em tools/revisados.json (entra no app) e, se for de Específicas com pendência de norma,
// em tools/conferir.json (o app avisa "Em conferência").
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { P, readJ } from './lib.mjs';
import { validateTopic } from './validate.mjs';

const file = process.argv[2];
if (!file) { console.error('uso: node tools/fechar-lote.mjs <resultado.json>'); process.exit(2); }
const o = JSON.parse(readFileSync(file, 'utf8'));
const arr = Array.isArray(o) ? o : Array.isArray(o.result) ? o.result : JSON.parse(o.result);
mkdirSync(P('work', 'pendencias'), { recursive: true });
const rev = new Set(readJ(P('tools', 'revisados.json'))), conf = new Set(readJ(P('tools', 'conferir.json')));
const NORMA = /NBR|NR-?\d|norma|lei|decreto|DNIT|busca|conferir|confirm/i;
for (const r of arr) {
  if (!r || !r.id) continue;
  writeFileSync(P('work', 'pendencias', r.id + '.json'), JSON.stringify(r, null, 1));
  const { errs } = validateTopic(r.id);
  const ok = r.validou && !errs.length;
  if (ok) { rev.add(r.id); if (/^ce/.test(r.id) && (r.pendencias || []).some(p => NORMA.test(p))) conf.add(r.id); }
  console.log(`${r.id}: ${ok ? 'publicar' : 'FORA (' + (errs[0] || 'editor não validou') + ')'} · q${r.questoesFinais} · cegas ${r.confirmadasCegas} · pendências ${(r.pendencias || []).length}${conf.has(r.id) ? ' · em conferência' : ''}`);
}
const w = (name, set) => writeFileSync(P('tools', name), JSON.stringify([...set].sort()) + '\n');
w('revisados.json', rev); w('conferir.json', conf);
console.log(`revisados: ${rev.size} · em conferência: ${conf.size}`);
