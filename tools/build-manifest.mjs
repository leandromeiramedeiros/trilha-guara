// Uso: node tools/build-manifest.mjs
// Junta data/plano.json + data/topics/*.json válidos em data/manifest.json (lido pelo app).
import { readFileSync, existsSync } from 'node:fs';
import { P, readJ, writeJ, topicFile, sha } from './lib.mjs';
import { validateTopic } from './validate.mjs';

const plano = readJ(P('data', 'plano.json'));
let ready = 0, nq = 0, nf = 0, nl = 0;
const skipped = [];
// Só entra no app o tópico cujo editor fechou a revisão (resolução cega + checagem de fatos).
const revisados = new Set(existsSync(P('tools', 'revisados.json')) ? readJ(P('tools', 'revisados.json')) : []);
const pend = [];
// Tópicos publicados com valores de norma ainda não conferidos na fonte oficial (o app avisa o aluno).
const conferir = new Set(existsSync(P('tools', 'conferir.json')) ? readJ(P('tools', 'conferir.json')) : []);
const topics = plano.topicos.map(meta => {
  const base = { id: meta.id, materia: meta.materia, titulo: meta.titulo, peso: meta.peso, ready: false, licoes: [], nQuestoes: 0, nFlash: 0 };
  if (!existsSync(topicFile(meta.id))) return base;
  let { errs } = validateTopic(meta.id);
  if (process.env.PARCIAL) errs = errs.filter(e => !/mínimo de \d+ questões/.test(e)); // só para testes locais
  if (errs.length) { skipped.push(`${meta.id} (${errs.length} erros)`); return base; }
  if (!revisados.has(meta.id)) { pend.push(meta.id); return base; }
  const raw = readFileSync(topicFile(meta.id), 'utf8');
  const t = JSON.parse(raw.replace(/^﻿/, ''));
  ready++; nq += t.questoes.length; nf += t.flashcards.length; nl += t.licoes.length;
  return { ...base, ready: true, conferir: conferir.has(meta.id) || undefined, hash: sha(raw), licoes: t.licoes.map(l => ({ id: l.id, titulo: l.titulo, min: l.min })), nQuestoes: t.questoes.length, nFlash: t.flashcards.length };
});
const manifest = { gerado: new Date().toISOString().slice(0, 10), prova: plano.prova, materias: plano.materias, ordem: plano.ordem, provasOficiais: plano.provasOficiais || [], topics };
manifest.versao = sha(JSON.stringify(manifest));
writeJ(P('data', 'manifest.json'), manifest);
const missOrdem = plano.topicos.filter(t => !plano.ordem.includes(t.id)).map(t => t.id);
console.log(`manifest: ${ready}/${plano.topicos.length} tópicos prontos · ${nl} lições · ${nf} flashcards · ${nq} questões`);
if (pend.length) console.log('válidos, aguardando revisão do editor (fora do app): ' + pend.join(', '));
if (skipped.length) console.log('fora do manifest por erro de validação: ' + skipped.join(', '));
if (missOrdem.length) console.log('ATENÇÃO: tópicos fora de "ordem": ' + missOrdem.join(', '));
