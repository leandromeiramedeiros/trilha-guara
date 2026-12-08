// Uso: node tools/validate.mjs [id ...]   (sem argumentos: valida todos)
// Sai com código 1 se houver ERRO. Avisos não reprovam.
import { existsSync } from 'node:fs';
import { P, readJ, topicFile, listTopicIds, strip } from './lib.mjs';

const plano = readJ(P('data', 'plano.json'));
const metaById = Object.fromEntries(plano.topicos.map(t => [t.id, t]));
const ALLOWED = new Set(['b', 'i', 'em', 'strong', 'u', 'sup', 'sub', 'br', 'p', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'code', 'span', 'div',
  'svg', 'g', 'line', 'rect', 'circle', 'ellipse', 'path', 'polygon', 'polyline', 'text', 'tspan', 'defs', 'marker']);
const CLASSES = new Set(['formula', 'frac', 'callout', 'f']);
const MIN = { ce: { licoes: 2, flash: 12, q: 20 }, mat: { licoes: 2, flash: 8, q: 25 }, pt: { licoes: 2, flash: 10, q: 20 }, info: { licoes: 1, flash: 12, q: 15 } };

export function checkHtml(s, where, E, W) {
  if (typeof s !== 'string' || !s.trim()) { E(`${where}: texto vazio`); return; }
  for (const m of s.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g)) {
    const tag = m[1].toLowerCase();
    if (!ALLOWED.has(tag)) E(`${where}: tag não permitida <${tag}>`);
    if (/\son\w+\s*=|javascript:|\bstyle\s*=|\bhref\s*=|\bsrc\s*=/i.test(m[2])) E(`${where}: atributo proibido em <${tag}> (${m[2].trim().slice(0, 40)})`);
    const c = /class\s*=\s*"([^"]*)"/.exec(m[2]);
    if (c) for (const k of c[1].split(/\s+/).filter(Boolean)) if (!CLASSES.has(k)) E(`${where}: classe desconhecida "${k}"`);
  }
  if (/<svg\b/i.test(s) && !/viewBox=/i.test(s)) E(`${where}: <svg> sem viewBox`);
  if (/<svg\b[^>]*\swidth=|<svg\b[^>]*\sheight=/i.test(s)) W(`${where}: <svg> com width/height fixos (use só viewBox)`);
  if (/(?<!R)\$[^$\n]{1,80}(?<!R)\$|\\frac|\\sqrt|\\times|\\cdot/.test(s)) E(`${where}: LaTeX não é renderizado (use Unicode/HTML)`);
  if (/\*\*[^*]+\*\*/.test(s)) E(`${where}: Markdown (**negrito**) não é renderizado (use <b>)`);
  const open = (s.match(/<(?!\/|br\b)[a-zA-Z][^>]*[^/]>|<(?!\/|br\b)[a-zA-Z]>/g) || []).length, close = (s.match(/<\/[a-zA-Z]+>/g) || []).length;
  if (Math.abs(open - close) > 0 && !/<(line|rect|circle|ellipse|path|polygon|polyline)\b[^>]*\/>/.test(s)) W(`${where}: tags possivelmente desbalanceadas (${open} abre / ${close} fecha)`);
}
/* ---- narração e mídia (modo ouvir) ---- */
const nums = s => (strip(String(s || '')).match(/\d+(?:[.,]\d+)*/g) || []).map(x => x.replace(/\.(?=\d{3}(\D|$))/g, ''));
const words = s => strip(String(s || '')).split(/\s+/).filter(Boolean).length;
const BAD_SPEECH = /[<>=×÷%²³√≥≤±°\/]|\$/;
const ABBR = /\d\s?(mm|cm|km|kg|MPa|kPa|kN|m²|m³|mL|km\/h)\b/;
function checkFala(text, where, base, free, E, W, lim = [12, 150]) {
  if (typeof text !== 'string' || !text.trim()) { E(`${where}: narração vazia`); return; }
  if (BAD_SPEECH.test(text)) E(`${where}: narração com símbolo ou tag (escreva por extenso: "por cento", "vezes", "é igual a", "sobre", "metros quadrados")`);
  if (ABBR.test(text)) W(`${where}: unidade abreviada na narração (escreva "megapascais", "centímetros"...)`);
  const w = words(text);
  if (w < lim[0] || w > lim[1]) W(`${where}: narração com ${w} palavras (alvo ${lim[0]} a ${lim[1]})`);
  const extra = nums(text).filter(n => !base.has(n) && !(/^\d+$/.test(n) && Number(n) <= free));
  if (extra.length) E(`${where}: número(s) na narração que não estão no texto verificado da tela: ${[...new Set(extra)].join(', ')} (não acrescente dados; números sempre em algarismos)`);
}
/* Lint geométrico de figura: tudo dentro do viewBox, rótulos sem sobreposição, só cores do tema.
   Estima a largura do texto (0,56 × tamanho da fonte por caractere). Devolve a lista de problemas. */
export function lintFig(svg) {
  const out = [], s = String(svg || '');
  const vb = (s.match(/viewBox\s*=\s*"([^"]+)"/i) || [])[1];
  if (!vb) return ['sem viewBox'];
  const [vx, vy, vw, vh] = vb.trim().split(/[\s,]+/).map(Number);
  if (![vx, vy, vw, vh].every(Number.isFinite) || vw < 200 || vw > 400 || vh < 60 || vh > 320) out.push(`viewBox fora do padrão (largura 200 a 400, altura 60 a 320): "${vb}"`);
  if (/\stransform\s*=/i.test(s)) out.push('não use transform (posicione por coordenadas)');
  if (/<(tspan|style|image|foreignObject|script|a|use|defs)\b/i.test(s)) out.push('elemento não permitido em figura (tspan, style, image, foreignObject, script, a, use, defs)');
  for (const m of s.matchAll(/\s(fill|stroke)\s*=\s*"([^"]*)"/gi)) if (!/^(none|currentColor)$/i.test(m[2].trim())) out.push(`cor fixa ${m[1]}="${m[2]}" (use currentColor ou none; para preencher claro use fill-opacity)`);
  const attr = (a, k) => { const r = a.match(new RegExp('\\s' + k + '\\s*=\\s*"([^"]*)"', 'i')); return r ? r[1] : null; };
  const boxes = [];
  for (const m of s.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/gi)) {
    const a = ' ' + m[1], txt = strip(m[2]).replace(/&[a-z#0-9]+;/gi, 'x');
    const x = Number(attr(a, 'x')), y = Number(attr(a, 'y')), fs = Number(attr(a, 'font-size'));
    if (!Number.isFinite(x) || !Number.isFinite(y) || attr(a, 'x') == null || attr(a, 'y') == null) { out.push(`<text> sem x/y numéricos: "${txt.slice(0, 30)}"`); continue; }
    if (!Number.isFinite(fs) || fs < 11 || fs > 18) { out.push(`<text> "${txt.slice(0, 30)}": font-size deve ser um número de 11 a 18`); continue; }
    const w = txt.length * fs * 0.56, anc = (attr(a, 'text-anchor') || 'start').toLowerCase();
    const x0 = anc === 'middle' ? x - w / 2 : anc === 'end' ? x - w : x;
    const b = { t: txt, x0, x1: x0 + w, y0: y - 0.8 * fs, y1: y + 0.25 * fs };
    if (b.x0 < vx - 3 || b.x1 > vx + vw + 3 || b.y0 < vy - 3 || b.y1 > vy + vh + 3) out.push(`texto "${txt.slice(0, 30)}" sai do viewBox (ocupa x ${Math.round(b.x0)} a ${Math.round(b.x1)}, y ${Math.round(b.y0)} a ${Math.round(b.y1)})`);
    for (const o of boxes) if (Math.min(b.x1, o.x1) - Math.max(b.x0, o.x0) > 3 && Math.min(b.y1, o.y1) - Math.max(b.y0, o.y0) > 3) out.push(`textos sobrepostos: "${txt.slice(0, 24)}" e "${o.t.slice(0, 24)}"`);
    boxes.push(b);
  }
  if (!/<(line|rect|circle|ellipse|path|polygon|polyline)\b/i.test(s)) out.push('figura só com texto (desenhe a ideia: barras, setas, formas)');
  return out;
}
function checkFig(svg, where, base, E, W) {
  checkHtml(svg, where, E, W);
  for (const p of lintFig(svg)) W(`${where}: figura: ${p}`);
  if (!/^\s*<svg\b/i.test(svg || '')) E(`${where}: fig deve ser um <svg>`);
  const txt = (String(svg || '').match(/<text\b[^>]*>[\s\S]*?<\/text>/gi) || []).join(' ');
  const extra = nums(txt).filter(n => !base.has(n));
  if (extra.length) E(`${where}: número(s) na figura que não estão no texto verificado da tela: ${[...new Set(extra)].join(', ')}`);
}

const LETTER_REF = /\b(alternativas?|letras?|op[cç][aã]o|itens?)\s+\(?[A-Ea-e]\)?(?=[\s,.;:)]|$)|\bletra\s+"?[A-E]"?\b|\b(gabarito|resposta)\s*:?\s*\(?[A-E]\)?(?=[\s,.;:)]|$)/;
const POSITIONAL = /\b(anteriores|acima|abaixo)\b.*\b(alternativas?|op[cç][oõ]es|afirma)|todas as (alternativas|anteriores)|nenhuma das (alternativas|anteriores)|\bn\.?d\.?a\b/i;

export function validateTopic(id) {
  if (!metaById[id]) return { errs: [`id "${id}" não está em data/plano.json`], warns: [] };
  if (!existsSync(topicFile(id))) return { errs: ['arquivo não existe'], warns: [] };
  let t;
  try { t = readJ(topicFile(id)); } catch (e) { return { errs: ['JSON inválido: ' + e.message], warns: [] }; }
  return validateObj(id, t);
}

export function validateObj(id, t) {
  const errs = [], warns = [];
  const E = m => errs.push(m), W = m => warns.push(m);
  const meta = metaById[id];
  if (!meta) { E(`id "${id}" não está em data/plano.json`); return { errs, warns }; }
  if (t.id !== id) E(`campo id "${t.id}" difere do nome do arquivo`);
  if (t.materia !== meta.materia) E(`materia deve ser "${meta.materia}"`);
  if (!t.titulo) E('sem titulo');
  if (!Array.isArray(t.resumo) || t.resumo.length < 4 || t.resumo.length > 10) E('resumo deve ter 4 a 10 itens');
  else t.resumo.forEach((r, i) => checkHtml(r, `resumo[${i}]`, E, W));
  if (t.normas && !Array.isArray(t.normas)) E('normas deve ser lista de strings');
  const min = MIN[meta.materia];
  const ids = new Set();
  const uniq = (x, w) => { if (!x || typeof x !== 'string') return E(`${w}: sem id`); if (ids.has(x)) E(`id duplicado ${x}`); ids.add(x); };

  let nFala = 0, nFig = 0, nTelas = 0;
  if (!Array.isArray(t.licoes) || t.licoes.length < min.licoes) E(`mínimo de ${min.licoes} lições`);
  (t.licoes || []).forEach((l, li) => {
    const w = `licao[${li}]`;
    uniq(l.id, w);
    if (!new RegExp(`^${id}-l\\d+$`).test(l.id || '')) E(`${w}: id deve ser ${id}-lN`);
    if (!l.titulo) E(`${w}: sem titulo`);
    if (!(l.min >= 3 && l.min <= 20)) E(`${w}: min deve estar entre 3 e 20`);
    if (!Array.isArray(l.telas) || l.telas.length < 4 || l.telas.length > 14) E(`${w}: 4 a 14 telas`);
    let nq = 0, nex = 0;
    (l.telas || []).forEach((s, si) => {
      const ws = `${w}.tela[${si}]`;
      if (s.t === 'conceito' || s.t === 'dica') { if (!s.titulo) E(`${ws}: sem titulo`); checkHtml(s.html, ws + '.html', E, W); if (strip(s.html || '').length > 900) W(`${ws}: tela longa (${strip(s.html).length} caracteres); divida em duas`); }
      else if (s.t === 'exemplo') {
        nex++; checkHtml(s.enunciado, ws + '.enunciado', E, W);
        if (!Array.isArray(s.passos) || s.passos.length < 2 || s.passos.length > 8) E(`${ws}: exemplo precisa de 2 a 8 passos`); else s.passos.forEach((p, pi) => checkHtml(p, `${ws}.passos[${pi}]`, E, W));
        checkHtml(s.resposta, ws + '.resposta', E, W);
      } else if (s.t === 'quiz') {
        nq++; checkHtml(s.pergunta, ws + '.pergunta', E, W);
        if (!Array.isArray(s.alternativas) || s.alternativas.length < 2 || s.alternativas.length > 5) E(`${ws}: quiz com 2 a 5 alternativas`); else s.alternativas.forEach((a, ai) => checkHtml(a, `${ws}.alt[${ai}]`, E, W));
        if (!(Number.isInteger(s.correta) && s.correta >= 0 && s.correta < (s.alternativas || []).length)) E(`${ws}: correta fora do intervalo`);
        checkHtml(s.explicacao, ws + '.explicacao', E, W);
      } else E(`${ws}: tipo desconhecido "${s.t}"`);
      // mídia do modo ouvir (opcional até a etapa de narração; quando presente, é auditada)
      const base = new Set(nums([s.titulo, s.html, s.enunciado, ...(s.passos || []), s.resposta, s.pergunta, ...(s.alternativas || []), s.explicacao].filter(Boolean).join(' ')));
      const free = Math.max(3, (s.passos || []).length, (s.alternativas || []).length);
      if (s.fala != null) { nFala++; checkFala(s.fala, ws + '.fala', base, free, E, W, s.t === 'conceito' || s.t === 'dica' ? [25, 130] : [8, 150]); }
      if (s.t === 'exemplo' && s.fala != null) {
        if (!Array.isArray(s.falaPassos) || s.falaPassos.length !== (s.passos || []).length) E(`${ws}: falaPassos deve ter uma narração por passo (${(s.passos || []).length})`);
        else s.falaPassos.forEach((p, pi) => checkFala(p, `${ws}.falaPassos[${pi}]`, base, free, E, W, [6, 90]));
        checkFala(s.falaResposta, ws + '.falaResposta', base, free, E, W, [4, 70]);
      }
      if (s.t === 'quiz' && s.fala != null) checkFala(s.falaResposta, ws + '.falaResposta', base, free, E, W, [8, 110]);
      if (s.pontos != null) {
        if (!Array.isArray(s.pontos) || s.pontos.length < 2 || s.pontos.length > 4) E(`${ws}: pontos deve ter 2 a 4 itens`);
        else s.pontos.forEach((p, pi) => { checkHtml(p, `${ws}.pontos[${pi}]`, E, W); if (strip(p).length > 70) E(`${ws}.pontos[${pi}]: máximo de 70 caracteres (é para bater o olho)`); const ex = nums(p).filter(n => !base.has(n)); if (ex.length) E(`${ws}.pontos[${pi}]: número fora do texto verificado: ${ex.join(', ')}`); });
      } else if (s.fala != null && (s.t === 'conceito' || s.t === 'dica')) E(`${ws}: tela narrada precisa de "pontos" (palavras-chave na tela)`);
      if (s.fig != null) { nFig++; checkFig(s.fig, ws + '.fig', base, E, W); }
      nTelas++;
    });
    if (nq < 1) E(`${w}: precisa de pelo menos 1 tela "quiz"`);
    if (meta.materia === 'mat' && nex < 2) E(`${w}: lição de matemática precisa de pelo menos 2 exemplos resolvidos`);
  });

  if (!Array.isArray(t.flashcards) || t.flashcards.length < min.flash) E(`mínimo de ${min.flash} flashcards`);
  (t.flashcards || []).forEach((c, i) => {
    uniq(c.id, `flash[${i}]`);
    if (!new RegExp(`^${id}-f\\d+$`).test(c.id || '')) E(`flash[${i}]: id deve ser ${id}-fN`);
    checkHtml(c.frente, `flash[${i}].frente`, E, W); checkHtml(c.verso, `flash[${i}].verso`, E, W);
    if (strip(c.verso || '').length > 320) W(`flash[${i}]: verso longo; flashcard deve ser atômico`);
  });

  if (!Array.isArray(t.questoes) || t.questoes.length < min.q) E(`mínimo de ${min.q} questões (tem ${(t.questoes || []).length})`);
  const textos = new Set();
  if (t.textos != null && !Array.isArray(t.textos)) E('textos deve ser lista');
  (t.textos || []).forEach((x, i) => {
    uniq(x.id, `texto[${i}]`);
    if (!new RegExp(`^${id}-t\\d+$`).test(x.id || '')) E(`texto[${i}]: id deve ser ${id}-tN`);
    checkHtml(x.html, `texto[${i}].html`, E, W); textos.add(x.id);
    if (!x.titulo) E(`texto[${i}]: sem titulo`);
    if (!x.autoria) E(`texto[${i}]: sem autoria ("texto original" ou autor/obra em domínio público)`);
  });
  const stems = new Map();
  let mental = 0;
  (t.questoes || []).forEach((q, i) => {
    const w = `q[${q.id || i}]`;
    uniq(q.id, w);
    if (!new RegExp(`^${id}-q\\d+$`).test(q.id || '')) E(`${w}: id deve ser ${id}-qN`);
    checkHtml(q.enunciado, w + '.enunciado', E, W);
    if (!Array.isArray(q.alternativas) || q.alternativas.length !== 5) E(`${w}: precisa de exatamente 5 alternativas`);
    else {
      q.alternativas.forEach((a, ai) => { checkHtml(a, `${w}.alt[${ai}]`, E, W); if (/^\s*\(?[A-Ea-e]\)\s|^\s*[A-Ea-e][).]\s/.test(strip(a))) E(`${w}.alt[${ai}]: não prefixe a alternativa com letra`); if (POSITIONAL.test(strip(a))) E(`${w}.alt[${ai}]: alternativa posicional ("todas as anteriores" etc.) quebra com embaralhamento`); });
      const norm = q.alternativas.map(a => strip(a).toLowerCase());
      if (new Set(norm).size !== 5) E(`${w}: alternativas repetidas`);
      const lens = norm.map(a => a.length), c = lens[q.correta], others = lens.filter((_, k) => k !== q.correta);
      if (c > 60 && c > 1.8 * Math.max(...others)) W(`${w}: a correta é muito mais longa que as demais (denuncia o gabarito)`);
    }
    if (!(Number.isInteger(q.correta) && q.correta >= 0 && q.correta <= 4)) E(`${w}: correta deve ser 0..4`);
    checkHtml(q.explicacao, w + '.explicacao', E, W);
    if (strip(q.explicacao || '').length < 60) E(`${w}: explicação curta demais`);
    if (LETTER_REF.test(strip(q.explicacao || '')) || LETTER_REF.test(strip(q.enunciado || ''))) E(`${w}: referência a letra de alternativa (as alternativas são embaralhadas; refira-se ao conteúdo)`);
    if (![1, 2, 3].includes(q.dif)) E(`${w}: dif deve ser 1, 2 ou 3`);
    if (!['mental', 'papel'].includes(q.calc)) E(`${w}: calc deve ser "mental" ou "papel"`);
    if (q.calc === 'mental') mental++;
    if (!q.sub) E(`${w}: sem "sub" (subtópico)`);
    if (q.texto != null && !textos.has(q.texto)) E(`${w}: texto "${q.texto}" não existe em textos`);
    const key = strip(q.enunciado || '').toLowerCase().slice(0, 90);
    if (stems.has(key)) W(`${w}: enunciado muito parecido com ${stems.get(key)}`); stems.set(key, q.id);
  });
  if (nFala && nFala < nTelas) E(`narração incompleta: ${nFala}/${nTelas} telas com "fala"`);
  if (t.mapa != null) {
    const all = new Set(nums(JSON.stringify([t.resumo, (t.licoes || []).map(l => (l.telas || []).map(s => [s.titulo, s.html, s.enunciado, s.passos, s.resposta, s.pergunta, s.alternativas, s.explicacao])), t.flashcards])));
    if (!t.mapa.centro || !Array.isArray(t.mapa.ramos) || t.mapa.ramos.length < 3 || t.mapa.ramos.length > 6) E('mapa: precisa de "centro" e de 3 a 6 ramos');
    else t.mapa.ramos.forEach((r, ri) => {
      if (!r.titulo || !Array.isArray(r.itens) || r.itens.length < 2 || r.itens.length > 5) return E(`mapa.ramos[${ri}]: titulo + 2 a 5 itens`);
      [r.titulo, ...r.itens].forEach((x, xi) => { checkHtml(x, `mapa.ramos[${ri}][${xi}]`, E, W); if (strip(x).length > 60) E(`mapa.ramos[${ri}][${xi}]: máximo de 60 caracteres`); const ex = nums(x).filter(n => !all.has(n)); if (ex.length) E(`mapa.ramos[${ri}][${xi}]: número que não aparece no material verificado: ${ex.join(', ')}`); });
    });
  }
  if (t.videos != null) {
    if (!Array.isArray(t.videos) || t.videos.length > 4) E('videos: lista de até 4 itens');
    else t.videos.forEach((v, vi) => { if (!/^https:\/\/(www\.youtube\.com\/watch\?v=|youtu\.be\/)[\w-]{11}/.test(v.url || '')) E(`videos[${vi}]: url deve ser do YouTube`); if (!v.titulo || !v.canal) E(`videos[${vi}]: sem titulo/canal`); if (v.verificado !== true) E(`videos[${vi}]: não verificado por tools/check-videos.mjs`); });
  }
  const nq = (t.questoes || []).length;
  if (nq && mental / nq < 0.5) W(`só ${mental}/${nq} questões são "mental"; o candidato estuda no ônibus (alvo ≥ 60%)`);
  if (nq) { const d = [0, 0, 0, 0, 0]; t.questoes.forEach(q => d[q.correta]++); if (Math.max(...d) > nq * 0.4) W(`gabarito concentrado numa posição: ${d.join('/')}`); }
  return { errs, warns, stats: { licoes: (t.licoes || []).length, flash: (t.flashcards || []).length, q: nq, mental, telas: nTelas, fala: nFala, fig: nFig, mapa: !!t.mapa, videos: (t.videos || []).length } };
}

if (process.argv[1] && process.argv[1].endsWith('validate.mjs')) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : listTopicIds();
  let bad = 0;
  for (const id of ids) {
    const { errs, warns, stats } = validateTopic(id);
    const head = `${id}: ${errs.length ? 'ERRO' : 'OK'}` + (stats ? ` (${stats.licoes} lições, ${stats.flash} flashcards, ${stats.q} questões, ${stats.mental} mentais; narração ${stats.fala}/${stats.telas} telas, ${stats.fig} figuras, mapa ${stats.mapa ? 'sim' : 'não'}, ${stats.videos} vídeos)` : '');
    console.log(head);
    errs.forEach(e => console.log('  ERRO  ' + e));
    warns.forEach(e => console.log('  aviso ' + e));
    if (errs.length) bad++;
  }
  process.exit(bad ? 1 : 0);
}
