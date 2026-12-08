// Uso: node tools/validate-treino.mjs <id> [--draft]   (--draft lê work/treino/<id>.json; sem ele, data/treino/<id>.json)
//      node tools/validate-treino.mjs --all
// Valida o arquivo de TREINO de um tópico: roteiros de resolução, resoluções guiadas (passo a passo
// interativo de uma questão do banco) e afirmações de certo/errado. Fica fora de data/topics para que
// um erro aqui nunca derrube o tópico auditado.
import { existsSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { P, readJ, topicFile, strip } from './lib.mjs';
import { checkHtml } from './validate.mjs';

const nums = s => (strip(String(s || '')).match(/\d+(?:[.,]\d+)*/g) || []).map(x => x.replace(/\.(?=\d{3}(\D|$))/g, ''));
const toNum = s => Number(String(s).replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
const LETTER = /\b(alternativas?|letras?|op[cç][aã]o)\s+\(?[A-Ea-e]\)?(?=[\s,.;:)]|$)|\b(gabarito|resposta)\s*:?\s*\(?[A-E]\)?(?=[\s,.;:)]|$)/;
export const treinoFile = (id, draft) => draft ? P('work', 'treino', id + '.json') : P('data', 'treino', id + '.json');

export function validateTreinoObj(id, o, t) {
  const errs = [], warns = [];
  const E = m => errs.push(m), W = m => warns.push(m);
  const txt = (s, where, max, min = 1) => {
    if (typeof s !== 'string' || strip(s).length < min) return E(`${where}: texto ausente ou curto demais`);
    if (strip(s).length > max) E(`${where}: máximo de ${max} caracteres (tem ${strip(s).length})`);
    checkHtml(s, where, E, W);
    if (/<svg|<table/i.test(s)) E(`${where}: sem figura nem tabela aqui (texto curto)`);
    if (LETTER.test(strip(s))) E(`${where}: não cite letra de alternativa (a ordem é embaralhada no app)`);
  };
  if (!o || o.id !== id) E('campo "id" não confere com o tópico');
  const qById = Object.fromEntries(t.questoes.map(q => [q.id, q]));
  const all = new Set(nums(JSON.stringify(t)));
  const seen = new Set();
  const uid = (x, pre, where) => { if (typeof x !== 'string' || !new RegExp(`^${id}-${pre}\\d+$`).test(x)) E(`${where}: id deve ser ${id}-${pre}N`); else if (seen.has(x)) E(`${where}: id repetido ${x}`); seen.add(x); };

  const rot = o.roteiros || [];
  if (!Array.isArray(rot) || rot.length > 6) E('roteiros: lista de até 6');
  else rot.forEach((r, i) => {
    const w = `roteiros[${i}]`; uid(r.id, 'r', w);
    txt(r.titulo, w + '.titulo', 60, 4); txt(r.reconhecer, w + '.reconhecer', 180, 15); txt(r.armadilha, w + '.armadilha', 180, 10);
    if (!Array.isArray(r.passos) || r.passos.length < 3 || r.passos.length > 6) E(`${w}: passos deve ter 3 a 6 itens`);
    else r.passos.forEach((p, k) => txt(p, `${w}.passos[${k}]`, 140, 8));
    if (r.exemplo != null && !qById[r.exemplo]) E(`${w}: exemplo "${r.exemplo}" não é questão deste tópico`);
  });
  const rotIds = new Set(rot.map(r => r.id));

  const gs = o.guiadas || [];
  const usedQ = new Set();
  if (!Array.isArray(gs)) E('guiadas: deve ser lista');
  else gs.forEach((g, i) => {
    const w = `guiadas[${i}]${g && g.id ? ' ' + g.id : ''}`; uid(g.id, 'g', w);
    const q = qById[g.q];
    if (!q) return E(`${w}: "q" (${g.q}) não é questão deste tópico`);
    if (usedQ.has(g.q)) E(`${w}: a questão ${g.q} já tem resolução guiada`); usedQ.add(g.q);
    if (q.texto) E(`${w}: não use questão com texto-base`);
    if (g.roteiro != null && !rotIds.has(g.roteiro)) E(`${w}: roteiro "${g.roteiro}" não existe`);
    txt(g.fecho, w + '.fecho', 260, 15);
    if (!Array.isArray(g.passos) || g.passos.length < 3 || g.passos.length > 8) return E(`${w}: de 3 a 8 passos`);
    g.passos.forEach((p, k) => {
      const wp = `${w}.passos[${k}]`;
      txt(p.pergunta, wp + '.pergunta', 220, 8); txt(p.explica, wp + '.explica', 280, 8);
      if (p.dica != null) txt(p.dica, wp + '.dica', 170, 5);
      if (p.tipo === 'escolha') {
        if (!Array.isArray(p.opcoes) || p.opcoes.length < 2 || p.opcoes.length > 4) return E(`${wp}: escolha precisa de 2 a 4 opções`);
        p.opcoes.forEach((x, j) => txt(x, `${wp}.opcoes[${j}]`, 100, 1));
        if (new Set(p.opcoes.map(x => strip(x).toLowerCase())).size !== p.opcoes.length) E(`${wp}: opções repetidas`);
        if (!Number.isInteger(p.correta) || p.correta < 0 || p.correta >= p.opcoes.length) E(`${wp}: "correta" fora do intervalo`);
      } else if (p.tipo === 'numero') {
        if (typeof p.valor !== 'number' || !Number.isFinite(p.valor)) E(`${wp}: "valor" deve ser número (use ponto decimal no JSON)`);
        if (p.tol != null && !(typeof p.tol === 'number' && p.tol >= 0)) E(`${wp}: "tol" deve ser número ≥ 0`);
        if (p.unidade != null && (typeof p.unidade !== 'string' || p.unidade.length > 14)) E(`${wp}: unidade com até 14 caracteres`);
        if (/<|>/.test(p.unidade || '')) E(`${wp}: unidade sem tags`);
      } else E(`${wp}: tipo deve ser "escolha" ou "numero"`);
    });
    // o último passo tem de chegar na alternativa correta da questão
    const last = g.passos[g.passos.length - 1], alt = strip(q.alternativas[q.correta]);
    if (last.tipo === 'numero') { if (!nums(alt).some(n => Math.abs(toNum(n) - last.valor) <= (last.tol || 0) + 1e-9)) E(`${w}: o valor do último passo (${last.valor}) não aparece na alternativa correta ("${alt}")`); }
    else if (last.tipo === 'escolha' && Array.isArray(last.opcoes)) { const c = strip(last.opcoes[last.correta] || '').toLowerCase(), a = alt.toLowerCase(); if (!c || !(a.includes(c) || c.includes(a))) E(`${w}: a opção certa do último passo ("${c}") não corresponde à alternativa correta ("${alt}")`); }
  });

  const vf = o.vf || [];
  if (!Array.isArray(vf)) E('vf: deve ser lista');
  else {
    vf.forEach((v, i) => {
      const w = `vf[${i}]${v && v.id ? ' ' + v.id : ''}`; uid(v.id, 'v', w);
      txt(v.afirmacao, w + '.afirmacao', 190, 20); txt(v.porque, w + '.porque', 240, 15);
      if (typeof v.certo !== 'boolean') E(`${w}: "certo" deve ser true ou false`);
      const ex = nums(v.porque).filter(n => !all.has(n));
      if (ex.length) E(`${w}.porque: número que não está no material auditado do tópico: ${[...new Set(ex)].join(', ')}`);
      if (v.certo === true) { const ex2 = nums(v.afirmacao).filter(n => !all.has(n)); if (ex2.length) E(`${w}.afirmacao (certa): número que não está no material auditado: ${[...new Set(ex2)].join(', ')}`); }
      if (/\b(sempre|nunca|jamais|somente|apenas|exclusivamente)\b/i.test(strip(v.afirmacao)) && v.certo === true) W(`${w}: afirmação CERTA com palavra absoluta; confira`);
    });
    if (vf.length >= 8) { const p = vf.filter(v => v.certo === true).length / vf.length; if (p < 0.35 || p > 0.65) E(`vf: ${Math.round(p * 100)}% certas; equilibre entre 35% e 65%`); }
    const dup = new Set(); for (const v of vf) { const k = strip(v.afirmacao || '').toLowerCase().replace(/\d+([.,]\d+)?/g, '#').slice(0, 70); if (dup.has(k)) W(`vf: afirmações muito parecidas: "${strip(v.afirmacao).slice(0, 50)}…"`); dup.add(k); }
  }
  if (!rot.length && !gs.length && !vf.length) E('arquivo vazio: sem roteiros, guiadas nem vf');
  return { errs, warns, stats: { r: rot.length, g: Array.isArray(gs) ? gs.length : 0, v: Array.isArray(vf) ? vf.length : 0 } };
}

export function validateTreino(id, draft = false) {
  const f = treinoFile(id, draft);
  if (!existsSync(f)) return { errs: ['arquivo não existe: ' + f], warns: [], stats: null };
  if (!existsSync(topicFile(id))) return { errs: ['tópico não existe'], warns: [], stats: null };
  let o; try { o = readJ(f); } catch (e) { return { errs: ['JSON inválido: ' + e.message], warns: [], stats: null }; }
  return validateTreinoObj(id, o, readJ(topicFile(id)));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2), draft = args.includes('--draft'), a = args.find(x => !x.startsWith('--'));
  const dir = draft ? P('work', 'treino') : P('data', 'treino');
  const ids = args.includes('--all') ? (existsSync(dir) ? readdirSync(dir).filter(f => /^[a-z]+\d+\.json$/.test(f)).map(f => f.slice(0, -5)).sort() : []) : [a];
  if (!ids[0]) { console.error('uso: node tools/validate-treino.mjs <id> [--draft] | --all'); process.exit(2); }
  let bad = 0;
  for (const id of ids) {
    const { errs, warns, stats } = validateTreino(id, draft);
    console.log(`${id}: ${errs.length ? 'ERRO' : 'OK'}` + (stats ? ` (${stats.r} roteiros, ${stats.g} guiadas, ${stats.v} certo/errado)` : ''));
    errs.forEach(m => console.log('  ERRO  ' + m)); warns.forEach(m => console.log('  aviso ' + m));
    if (errs.length) bad++;
  }
  process.exit(bad ? 1 : 0);
}
