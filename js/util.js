export const $ = (s, r = document) => r.querySelector(s);

export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    e.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return e;
}

/* replaceChildren que ignora null/false e aceita listas aninhadas */
export function mount(el, ...kids) { el.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false)); }

export const pad = n => String(n).padStart(2, '0');
export function dstr(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function parseD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
export function addDays(s, n) { const d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); }
export function diffDays(a, b) { return Math.round((parseD(b) - parseD(a)) / 864e5); }
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export function fmtDate(s) { const d = parseD(s); return `${WD[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; }
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const pct = (a, b) => b ? Math.round(100 * a / b) : 0;

export function hash(str) { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function shuffle(arr, r = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

let toastT;
export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400);
}
export function fmtMin(sec) { const m = Math.floor(sec / 60), s = sec % 60; return `${m}:${pad(s)}`; }
export const LETTERS = ['A', 'B', 'C', 'D', 'E'];

/* ---------- texto em trechos curtos (uma ideia por toque) ---------- */
const plainLen = s => s.replace(/<[^>]+>/g, '').length;
const balanced = s => { const x = s.replace(/<br\s*\/?>/gi, ''); return (x.match(/<[a-z][^>]*>/gi) || []).length === (x.match(/<\/[a-z0-9]+>/gi) || []).length; };
/* um parágrafo vira frases; frases curtas vizinhas ficam juntas (até ~150 caracteres por trecho) */
export function frases(html, max = 150) {
  const sents = []; let buf = '';
  for (const p of html.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý"“(<])/)) { buf = buf ? buf + ' ' + p : p; if (balanced(buf)) { sents.push(buf); buf = ''; } }
  if (buf) sents.push(buf);
  const out = [];
  for (const s of sents) { const k = out.length - 1; if (k >= 0 && plainLen(out[k]) + plainLen(s) <= max) out[k] += ' ' + s; else out.push(s); }
  return out;
}
const BLOCO = new Set(['P', 'OL', 'UL', 'DIV', 'TABLE', 'SVG', 'FIGURE', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'DETAILS', 'PRE', 'HR']);
/* nós do primeiro nível; texto e marcação inline soltos (b, i, sup...) são reunidos em parágrafos, um por <br> */
function topo(html) {
  const tpl = document.createElement('template'); tpl.innerHTML = html || '';
  const out = []; let p = null;
  const flush = () => { if (p && p.textContent.trim()) out.push(p); p = null; };
  for (const n of [...tpl.content.childNodes]) {
    if (n.nodeType === 1 && BLOCO.has(n.tagName.toUpperCase())) { flush(); out.push(n); }
    else if (n.nodeType === 1 && n.tagName === 'BR') flush();
    else if (n.nodeType === 1 || n.nodeType === 3) (p = p || document.createElement('p')).append(n);
  }
  flush();
  return out;
}
/* quebra o HTML de uma tela em blocos pequenos: frases, itens de lista, tabela, figura */
export function trechos(html, max = 150) {
  const out = [];
  for (const n of topo(html)) {
    const tag = n.tagName.toLowerCase();
    if (tag === 'p' && !n.querySelector('svg,table')) for (const s of frases(n.innerHTML.trim(), max)) out.push(h('p', { html: s }));
    else if ((tag === 'ul' || tag === 'ol') && n.children.length > 1) {
      // itens curtos vizinhos ficam no mesmo trecho (até ~110 caracteres)
      let cur = null, len = 0;
      [...n.children].forEach((li, k) => {
        const w = li.textContent.length;
        if (!cur || len + w > Math.max(110, max - 40)) { cur = document.createElement(tag); if (tag === 'ol') cur.start = k + 1; out.push(cur); len = 0; }
        cur.append(li); len += w;
      });
    }
    else out.push(n);
  }
  return out;
}

/* resolução em passos: cada item de lista numerada é um passo; o resto vira trechos curtos */
export function blocos(html) {
  const out = [];
  for (const n of topo(html)) {
    if (n.tagName === 'OL' && n.children.length > 1) {
      [...n.children].forEach((li, k) => out.push(h('div', { class: 'step' }, h('div', { class: 'n' }, `Passo ${k + 1}`), h('div', { class: 'content', html: li.innerHTML }))));
    } else out.push(...trechos(n.outerHTML, 260));
  }
  return out;
}
/* mostra um bloco por toque; "mostrar tudo" abre o resto */
export function passoAPasso(html) {
  const parts = blocos(html);
  const box = h('div', { class: 'content trechos passos' });
  if (parts.length <= 1) { box.classList.add('fim'); parts.forEach(p => { p.classList.add('trecho'); box.append(p); }); return box; }
  let k = 0;
  const btn = h('button', { class: 'btn block mt', onclick: () => step(false) });
  const all = h('button', { class: 'btn ghost sm', onclick: () => { while (k < parts.length) step(true); } }, 'mostrar tudo');
  const foot = h('div', null, btn, h('div', { class: 'center mt' }, all));
  function step(quiet) {
    box.querySelectorAll('.now').forEach(e => e.classList.remove('now'));
    const el = parts[k++]; el.classList.add('trecho', 'now'); box.append(el);
    if (k >= parts.length) { box.classList.add('fim'); foot.remove(); } else btn.textContent = `Ver próximo passo · ${k}/${parts.length}`;
    if (!quiet && k > 1) el.scrollIntoView({ block: 'center' });
  }
  step(true);
  return h('div', null, box, foot);
}
