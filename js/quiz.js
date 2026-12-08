import { S, save, answerQ, today } from './store.js';
import { question, manifest, topicOf } from './data.js';
import { completeTask } from './plan.js';
import { runNext, nextLabel } from './flow.js';
import { h, $, shuffle, rng, hash, fmtMin, LETTERS, toast, pct, mount, passoAPasso } from './util.js';

const QK = 'gc.quiz';
let Q = null, timer = null;

function persist() { try { localStorage.setItem(QK, JSON.stringify(Q)); } catch (e) { /* ignora */ } }
export function activeQuiz() {
  if (Q) return Q;
  try { Q = JSON.parse(localStorage.getItem(QK)); } catch (e) { Q = null; }
  return Q;
}
export function clearQuiz() { Q = null; clearInterval(timer); try { localStorage.removeItem(QK); } catch (e) { /* ignora */ } }

/* spec: {title, ids, task?, exam?:bool, back?:hash} */
export function startQuiz(spec) {
  if (!spec.ids || !spec.ids.length) { toast('Sem questões disponíveis para este filtro ainda.'); return false; }
  Q = { title: spec.title, ids: spec.ids, task: spec.task || null, exam: !!spec.exam, back: spec.back || '#/hoje', i: 0, ans: {}, flag: {}, seed: Date.now() % 1e9, start: Date.now(), limit: spec.exam ? Math.round(spec.ids.length * 216) : 0, done: false, qStart: Date.now() };
  persist();
  location.hash = '#/quiz';
  return true;
}

const order = (qid) => shuffle([0, 1, 2, 3, 4], rng(hash(qid) ^ Q.seed));

export async function renderQuiz(view, setTitle) {
  const q = activeQuiz();
  if (!q) { location.hash = '#/hoje'; return; }
  document.body.classList.add('focus');
  setTitle(q.title, q.back);
  clearInterval(timer);
  if (q.done) return renderResult(view);
  return q.exam ? renderExam(view) : renderPractice(view);
}

function textoBase(item) {
  const x = item && item._texto;
  if (!x) return null;
  return h('details', { class: 'card', open: true }, h('summary', null, 'Texto: ' + x.titulo), h('div', { class: 'content', html: x.html }), h('p', { class: 'small muted' }, x.autoria || ''));
}

function scratchBtn() { return h('button', { class: 'fab', 'aria-label': 'Abrir rascunho', onclick: () => openScratch() }, '✏'); }

async function qHeader(item, extra) {
  const m = await manifest();
  const t = m.byId[topicOf(item.id)];
  return h('div', { class: 'qhead' },
    h('span', { class: 'pill ' + t.materia }, t.titulo),
    item.calc === 'papel' ? h('span', { class: 'pill warn' }, 'precisa de rascunho') : null,
    extra);
}

/* depois de errar: o aluno marca ONDE errou; o perfil de erros aparece em Progresso */
export const ERROS = [['leitura', 'Li errado o enunciado'], ['montagem', 'Não soube montar'], ['conta', 'Errei na conta'], ['unidade', 'Unidade ou conversão'], ['conteudo', 'Não sabia a regra'], ['pressa', 'Distração ou pressa']];
function ondeErrei(qid) {
  const box = h('div', { class: 'mt' });
  const draw = () => mount(box, h('div', { class: 'small muted mb' }, 'Onde foi o erro?'), h('div', { class: 'chips' }, ERROS.map(([k, lb]) => h('button', { class: 'chip' + ((S.err[qid] || {}).t === k ? ' on' : ''), onclick: () => { S.err[qid] = { t: k, d: today() }; save(); draw(); } }, lb))));
  draw();
  return box;
}

async function renderPractice(view) {
  const qid = Q.ids[Q.i];
  const item = await question(qid);
  if (!item) { Q.i++; if (Q.i >= Q.ids.length) Q.done = true; persist(); return renderQuiz(view, () => {}); }
  const ord = order(qid);
  const answered = Q.ans[qid] != null;
  let sel = answered ? Q.ans[qid] : null;
  const clock = h('span', { class: 'pill right' }, '0:00');
  if (!answered) { Q.qStart = Q.qStart || Date.now(); timer = setInterval(() => { clock.textContent = fmtMin(Math.floor((Date.now() - Q.qStart) / 1000)); }, 1000); }

  const alts = ord.map((orig, k) => h('button', {
    class: 'alt', onclick: e => { if (Q.ans[qid] != null) return; sel = orig; alts.forEach(a => a.classList.remove('sel')); e.currentTarget.classList.add('sel'); confirm.disabled = false; }
  }, h('span', { class: 'lt' }, LETTERS[k]), h('span', { class: 'grow', html: item.alternativas[orig] })));

  const fb = h('div');
  const confirm = h('button', { class: 'btn primary block', disabled: true, onclick: () => grade() }, 'Confirmar');
  const next = h('button', { class: 'btn primary block', hidden: true, onclick: () => { Q.i++; Q.qStart = Date.now(); if (Q.i >= Q.ids.length) Q.done = true; persist(); renderQuiz(view, () => {}); window.scrollTo(0, 0); } }, Q.i + 1 >= Q.ids.length ? 'Ver resultado' : 'Próxima');

  function paint() {
    alts.forEach((a, k) => { a.disabled = true; const orig = ord[k]; if (orig === item.correta) a.classList.add('right'); else if (orig === Q.ans[qid]) a.classList.add('wrong'); a.classList.remove('sel'); });
    const ok = Q.ans[qid] === item.correta;
    mount(fb, h('div', { class: 'explain' },
      h('div', { class: 'row mb' }, h('span', { class: 'pill ' + (ok ? 'ok' : 'bad') }, ok ? 'Acertou' : 'Errou — volta em 2 dias'), item.fonte ? h('span', { class: 'small muted' }, item.fonte) : null),
      // errou, ou é questão de rascunho: a resolução aparece um passo por vez, para comparar com o seu papel
      !ok || item.calc === 'papel' ? passoAPasso(item.explicacao) : h('div', { class: 'content', html: item.explicacao }),
      ok ? null : ondeErrei(qid)));
    confirm.hidden = true; next.hidden = false;
  }
  function grade() {
    if (sel == null) return;
    clearInterval(timer);
    Q.ans[qid] = sel; persist();
    answerQ(qid, sel === item.correta);
    paint();
  }

  mount(view, 
    h('div', { class: 'bar mb' }, h('i', { style: { width: pct(Q.i, Q.ids.length) + '%' } })),
    await qHeader(item, [h('span', { class: 'small muted' }, `${Q.i + 1}/${Q.ids.length}`), clock]),
    textoBase(item),
    h('div', { class: 'content', html: item.enunciado }),
    ...alts, fb,
    h('div', { class: 'sticky-actions' }, confirm, next),
    scratchBtn());
  if (answered) paint();
}

async function renderExam(view) {
  const qid = Q.ids[Q.i];
  const item = await question(qid);
  const ord = order(qid);
  const clock = h('span', { class: 'pill warn right' });
  const tick = () => {
    const left = Q.limit - Math.floor((Date.now() - Q.start) / 1000);
    clock.textContent = left > 0 ? `${Math.floor(left / 3600)}h${String(Math.floor(left % 3600 / 60)).padStart(2, '0')} restantes` : 'Tempo esgotado';
    if (left <= 0) finish(true);
  };
  timer = setInterval(tick, 5000); tick();
  const go = i => { Q.i = i; persist(); renderQuiz(view, () => {}); window.scrollTo(0, 0); };
  const alts = ord.map((orig, k) => h('button', { class: 'alt' + (Q.ans[qid] === orig ? ' sel' : ''), onclick: e => { Q.ans[qid] = orig; persist(); alts.forEach(a => a.classList.remove('sel')); e.currentTarget.classList.add('sel'); } },
    h('span', { class: 'lt' }, LETTERS[k]), h('span', { class: 'grow', html: item ? item.alternativas[orig] : '' })));
  const pal = h('div', { class: 'palette' }, Q.ids.map((id, i) => h('button', { class: (Q.ans[id] != null ? 'ans ' : '') + (i === Q.i ? 'cur ' : '') + (Q.flag[id] ? 'flag' : ''), onclick: () => go(i) }, i + 1)));
  function finish(auto) {
    if (!auto) { const blank = Q.ids.filter(id => Q.ans[id] == null).length; if (!window.confirm(blank ? `Faltam ${blank} questões em branco. Encerrar mesmo assim?` : 'Encerrar o simulado e ver o resultado?')) return; }
    clearInterval(timer);
    Q.done = true; Q.elapsed = Math.floor((Date.now() - Q.start) / 1000); persist();
    recordExam().then(() => renderQuiz(view, () => {}));
  }
  mount(view, 
    h('div', { class: 'row mb' }, h('span', { class: 'small muted' }, `Questão ${Q.i + 1} de ${Q.ids.length}`), clock),
    item ? await qHeader(item) : null,
    textoBase(item),
    h('div', { class: 'content', html: item ? item.enunciado : 'Questão indisponível.' }),
    ...alts,
    h('div', { class: 'btnrow' },
      h('button', { class: 'btn', disabled: Q.i === 0, onclick: () => go(Q.i - 1) }, '‹ Anterior'),
      h('button', { class: 'btn', onclick: () => { Q.flag[qid] = !Q.flag[qid]; persist(); renderQuiz(view, () => {}); } }, Q.flag[qid] ? '⚑ Marcada' : '⚐ Marcar'),
      h('button', { class: 'btn primary', disabled: Q.i === Q.ids.length - 1, onclick: () => go(Q.i + 1) }, 'Próxima ›')),
    h('details', { class: 'card', open: Q.i === Q.ids.length - 1 }, h('summary', null, 'Mapa da prova'), pal,
      h('button', { class: 'btn block', onclick: () => finish(false) }, 'Encerrar simulado')),
    scratchBtn());
}

async function recordExam() {
  const m = await manifest();
  const per = {}; let ok = 0;
  for (const id of Q.ids) {
    const item = await question(id); if (!item) continue;
    const mat = m.byId[topicOf(id)].materia;
    per[mat] = per[mat] || { n: 0, ok: 0 }; per[mat].n++;
    const right = Q.ans[id] === item.correta;
    if (right) { per[mat].ok++; ok++; }
    answerQ(id, right);
  }
  S.sims.push({ date: today(), n: Q.ids.length, ok, per, sec: Q.elapsed });
  save();
}

async function renderResult(view) {
  const m = await manifest();
  let ok = 0; const wrong = [];
  const per = {};
  for (const id of Q.ids) {
    const item = await question(id); if (!item) continue;
    const mat = m.byId[topicOf(id)].materia; per[mat] = per[mat] || { n: 0, ok: 0 }; per[mat].n++;
    if (Q.ans[id] === item.correta) { ok++; per[mat].ok++; } else wrong.push({ id, item });
  }
  const hadTask = !!Q.task;
  if (Q.task) { completeTask(Q.task); }
  const nl = hadTask ? nextLabel() : null;
  const n = Q.ids.length, p = pct(ok, n);
  const msg = p >= 85 ? 'Nível de aprovação. Mantenha.' : p >= 70 ? 'Bom. Os erros abaixo são o seu próximo ganho.' : 'Releia as explicações com calma: cada erro revisado vira ponto.';
  const back = Q.back;
  mount(view, 
    h('div', { class: 'card center' }, h('div', { class: 'stat' }, `${ok}/${n}`), h('div', { class: 'muted' }, `${p}% de acerto`), Q.exam ? h('div', { class: 'small muted' }, `Tempo: ${Math.floor(Q.elapsed / 60)} min · nota VUNESP: ${(ok * 100 / n).toFixed(1)}`) : null, h('p', { class: 'mt' }, msg)),
    Object.keys(per).length > 1 ? h('div', { class: 'card' }, Object.entries(per).map(([mat, v]) => h('div', { class: 'row', style: { margin: '6px 0' } }, h('span', { class: 'dot ' + mat }), h('span', { class: 'grow' }, m.materias[mat].nome), h('b', null, `${v.ok}/${v.n}`)))) : null,
    wrong.length ? h('h2', null, `Para rever (${wrong.length})`) : null,
    wrong.map(({ id, item }) => h('details', { class: 'card' },
      h('summary', null, h('span', { class: 'small muted' }, m.byId[topicOf(id)].titulo)),
      textoBase(item) ,
      h('div', { class: 'content mt', html: item.enunciado }),
      h('p', { class: 'mt' }, h('span', { class: 'pill bad' }, 'Sua resposta'), ' ', h('span', { html: Q.ans[id] != null ? item.alternativas[Q.ans[id]] : '(em branco)' })),
      h('p', { class: 'mt' }, h('span', { class: 'pill ok' }, 'Correta'), ' ', h('span', { html: item.alternativas[item.correta] })),
      h('div', { class: 'explain content', html: item.explicacao }))),
    h('div', { class: 'sticky-actions' }, nl ? h('button', { class: 'btn primary block', onclick: () => { clearQuiz(); runNext(); } }, 'Próximo: ' + nl) : null, h('button', { class: 'btn block' + (nl ? ' mt' : ' primary'), onclick: () => { clearQuiz(); location.hash = back; } }, nl ? 'Voltar ao plano' : 'Concluir')));
}

/* ---------- rascunho com o dedo ---------- */
let ctx = null;
export function openScratch() {
  const box = $('#scratch'), c = $('#scratch-canvas');
  box.hidden = false;
  const dpr = window.devicePixelRatio || 1;
  if (!ctx || c.width !== Math.round(c.clientWidth * dpr)) {
    c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr);
    ctx = c.getContext('2d'); ctx.scale(dpr, dpr); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.2;
  }
  ctx.strokeStyle = getComputedStyle(document.body).color;
}
export function initScratch() {
  const c = $('#scratch-canvas');
  let drawing = false;
  const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.addEventListener('pointerdown', e => { drawing = true; c.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); });
  c.addEventListener('pointermove', e => { if (!drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); });
  const end = () => { drawing = false; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  $('#scratch-clear').onclick = () => ctx && ctx.clearRect(0, 0, c.width, c.height);
  $('#scratch-close').onclick = () => { $('#scratch').hidden = true; };
}
