// Uso: node tools/fechar-normas.mjs <id> [<id> ...]
// Fecha a conferência de normas de cada tópico a partir de work/normas/<id>.ajuste.json:
// tira o id de tools/conferir.json (aviso genérico "Em conferência") e grava em data/conferir.json
// a lista do que continua sem fonte aberta (o app mostra essa lista no tópico).
import { existsSync, writeFileSync } from 'node:fs';
import { P, readJ } from './lib.mjs';
import { validateTopic } from './validate.mjs';

const ids = process.argv.slice(2);
if (!ids.length) { console.error('uso: node tools/fechar-normas.mjs <id> [...]'); process.exit(2); }
const flag = new Set(readJ(P('tools', 'conferir.json')));
const lista = existsSync(P('data', 'conferir.json')) ? readJ(P('data', 'conferir.json')) : {};
for (const id of ids) {
  const f = P('work', 'normas', id + '.ajuste.json');
  if (!existsSync(f)) { console.log(`${id}: sem ajuste; continua em conferência`); continue; }
  const r = readJ(f);
  const { errs } = validateTopic(id);
  if (!r.validou || errs.length) { console.log(`${id}: NÃO fechado (${errs[0] || 'ajuste não validou'})`); continue; }
  flag.delete(id);
  const rest = (r.restantes || []).filter(x => x && x.texto).map(x => ({ texto: String(x.texto).trim(), base: String(x.base || 'nenhuma fonte aberta').trim() }));
  if (rest.length) lista[id] = rest; else delete lista[id];
  console.log(`${id}: fechado · ${(r.ajustes || []).length} ajustes · ${rest.length} sem fonte aberta`);
}
writeFileSync(P('tools', 'conferir.json'), JSON.stringify([...flag].sort()) + '\n');
writeFileSync(P('data', 'conferir.json'), JSON.stringify(Object.fromEntries(Object.entries(lista).sort()), null, 1) + '\n');
console.log(`em conferência: ${flag.size} · tópicos com lista: ${Object.keys(lista).length}`);
