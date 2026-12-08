// Uso: node tools/build-manifest.mjs
// Junta data/plano.json + data/topics/*.json válidos em data/manifest.json (lido pelo app).
import { readFileSync, existsSync } from 'node:fs';
import { P, readJ, writeJ, topicFile, sha } from './lib.mjs';
import { validateTopic } from './validate.mjs';
import { execFileSync } from 'node:child_process';
import { validateTreinoObj, treinoFile } from './validate-treino.mjs';

// Tópico com edição em andamento (arquivo diferente do último commit) só entra com o conteúdo novo
// se estiver em PUBLICAR=id1,id2; senão o manifest descreve a versão já publicada (git HEAD),
// para o hash de cache bater com o arquivo que o site realmente serve.
const PUBLICAR = new Set((process.env.PUBLICAR || '').split(',').filter(Boolean));
const git = (...a) => execFileSync('git', a, { cwd: P(), encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
const headRaw = id => { try { return git('show', `HEAD:data/topics/${id}.json`); } catch (e) { return null; } };
const dirty = id => { try { git('diff', '--quiet', 'HEAD', '--', `data/topics/${id}.json`); return false; } catch (e) { return true; } };

const plano = readJ(P('data', 'plano.json'));
let ready = 0, nq = 0, nf = 0, nl = 0;
const skipped = [];
// Só entra no app o tópico cujo editor fechou a revisão (resolução cega + checagem de fatos).
const revisados = new Set(existsSync(P('tools', 'revisados.json')) ? readJ(P('tools', 'revisados.json')) : []);
const pend = [];
const emEdicao = [];
const treinoFora = [];
/* treino (roteiros, guiadas, certo/errado): arquivo à parte; se não validar, só ele fica de fora */
/* validado contra a versão do tópico que o manifest publica (não a que está em edição) */
const treinoDe = (id, t) => {
  if (!existsSync(treinoFile(id))) return undefined;
  let errs, stats;
  try { ({ errs, stats } = validateTreinoObj(id, readJ(treinoFile(id)), t)); } catch (e) { errs = ['JSON inválido: ' + e.message]; }
  if (errs.length) { treinoFora.push(`${id} (${errs[0]})`); return undefined; }
  return { hash: sha(readFileSync(treinoFile(id), 'utf8')), ...stats };
};
// Tópicos publicados com valores de norma ainda não conferidos na fonte oficial (o app avisa o aluno).
const conferir = new Set(existsSync(P('tools', 'conferir.json')) ? readJ(P('tools', 'conferir.json')) : []);
const topics = plano.topicos.map(meta => {
  const base = { id: meta.id, materia: meta.materia, titulo: meta.titulo, peso: meta.peso, transversal: meta.transversal || undefined, ready: false, licoes: [], nQuestoes: 0, nFlash: 0 };
  if (!existsSync(topicFile(meta.id))) return base;
  let { errs } = validateTopic(meta.id);
  if (process.env.PARCIAL) errs = errs.filter(e => !/mínimo de \d+ questões/.test(e)); // só para testes locais
  if (errs.length) { skipped.push(`${meta.id} (${errs.length} erros)`); return base; }
  if (!revisados.has(meta.id)) { pend.push(meta.id); return base; }
  let raw = readFileSync(topicFile(meta.id), 'utf8');
  if (!PUBLICAR.has(meta.id) && dirty(meta.id)) { const hr = headRaw(meta.id); if (hr != null) { raw = hr; emEdicao.push(meta.id); } }
  const t = JSON.parse(raw.replace(/^﻿/, ''));
  ready++; nq += t.questoes.length; nf += t.flashcards.length; nl += t.licoes.length;
  return { ...base, ready: true, conferir: conferir.has(meta.id) || undefined, hash: sha('r2' + raw), licoes: t.licoes.map(l => ({ id: l.id, titulo: l.titulo, min: l.min })), nQuestoes: t.questoes.length, nFlash: t.flashcards.length, treino: treinoDe(meta.id, t) };
});
const manifest = { gerado: new Date().toISOString().slice(0, 10), prova: plano.prova, materias: plano.materias, ordem: plano.ordem, provasOficiais: plano.provasOficiais || [], topics };
manifest.versao = sha(JSON.stringify(manifest));
writeJ(P('data', 'manifest.json'), manifest);
const missOrdem = plano.topicos.filter(t => !plano.ordem.includes(t.id)).map(t => t.id);
console.log(`manifest: ${ready}/${plano.topicos.length} tópicos prontos · ${nl} lições · ${nf} flashcards · ${nq} questões`);
if (treinoFora.length) console.log('treino fora do manifest: ' + treinoFora.join('; '));
const comTreino = topics.filter(t => t.treino);
if (comTreino.length) console.log(`treino: ${comTreino.length} tópicos · ${comTreino.reduce((a, t) => a + t.treino.g, 0)} guiadas · ${comTreino.reduce((a, t) => a + t.treino.v, 0)} certo/errado · ${comTreino.reduce((a, t) => a + t.treino.r, 0)} roteiros`);
if (emEdicao.length) console.log('em edição (manifest descreve a versão publicada): ' + emEdicao.join(', '));
if (pend.length) console.log('válidos, aguardando revisão do editor (fora do app): ' + pend.join(', '));
if (skipped.length) console.log('fora do manifest por erro de validação: ' + skipped.join(', '));
if (missOrdem.length) console.log('ATENÇÃO: tópicos fora de "ordem": ' + missOrdem.join(', '));
