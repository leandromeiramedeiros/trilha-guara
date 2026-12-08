import { S, save, today, dueErrors } from './store.js';
import { manifest, topic, topics } from './data.js';
import { addDays, diffDays, parseD, clamp, shuffle, rng, hash } from './util.js';

export const MODE_LABEL = { bus: 'Dia de ônibus', ferias: 'Férias · modo intensivo', livre: 'Dia livre (opcional)', reta: 'Reta final · só revisão', prova: 'Dia da prova', pos: 'Prova realizada' };
const SIM_VAC_DAYS = [5, 10, 14];

export function vacIndex(date) {
  const s = S.settings;
  if (!s.vacStart) return 0;
  const i = diffDays(s.vacStart, date);
  return i >= 0 && i < s.vacDays ? i + 1 : 0;
}
export function dayMode(date) {
  const s = S.settings, left = diffDays(date, s.examDate);
  if (left < 0) return 'pos';
  if (left === 0) return 'prova';
  if (left <= 3) return 'reta';
  if (vacIndex(date)) return 'ferias';
  return s.busDays.includes(parseD(date).getDay()) ? 'bus' : 'livre';
}
const W = { ferias: 8, bus: 3, livre: 0, reta: 0, prova: 0, pos: 0 };

/* fila de lições ainda não feitas, na ordem da trilha */
export async function lessonQueue() {
  const m = await manifest();
  const out = [];
  for (const id of m.ordem) {
    const t = m.byId[id];
    if (!t || !t.ready) continue;
    for (const l of t.licoes) if (!S.lessons[l.id]) out.push({ topic: id, lesson: l.id, titulo: l.titulo, min: l.min, materia: t.materia, tTitulo: t.titulo });
  }
  return out;
}
export function lessonQuota(date, remaining) {
  const mode = dayMode(date), mine = W[mode];
  if (!mine || !remaining) return 0;
  let w = 0;
  for (let d = date; diffDays(d, S.settings.examDate) > 3; d = addDays(d, 1)) w += W[dayMode(d)];
  const q = Math.ceil(remaining * mine / Math.max(w, 1));
  return mode === 'ferias' ? clamp(q, 5, 12) : clamp(q, 2, 5);
}
export async function pace() {
  const q = await lessonQueue();
  const d = today();
  let bus = 0, fer = 0;
  for (let x = d; diffDays(x, S.settings.examDate) > 3; x = addDays(x, 1)) { const md = dayMode(x); if (md === 'bus') bus++; if (md === 'ferias') fer++; }
  return { remaining: q.length, bus, fer, cap: bus * 5 + fer * 12, quota: lessonQuota(d, q.length) };
}

let tid = 0;
const T = (tipo, titulo, min, extra = {}) => ({ id: 't' + (++tid), tipo, titulo, min, done: false, ...extra });
const tLicao = l => T('licao', `Aula: ${l.titulo}`, l.min || 5, { topic: l.topic, lesson: l.lesson, sub: l.tTitulo, materia: l.materia });
const tQTop = (l, n, calc) => T('qtopico', `${n} questões: ${l.tTitulo}`, Math.round(n * 1.6), { topic: l.topic, n, calc, materia: l.materia });
const tCards = max => T('cards', `Flashcards (até ${max})`, Math.max(2, Math.round(max / 4)), { max });
const tErros = max => T('erros', 'Refazer questões erradas', Math.round(max * 1.5), { max });
const tGuiada = (l, n, materias) => T('guiada', l ? `Passo a passo: ${l.tTitulo}` : 'Passo a passo guiado', n * 4, l ? { topic: l.topic, n, materia: l.materia } : { n, materias });
const tVF = (l, n) => T('vf', l ? `Certo ou errado: ${l.tTitulo}` : 'Certo ou errado (misto)', Math.max(2, Math.round(n / 3)), l ? { topic: l.topic, n, materia: l.materia } : { topic: 'mix', n });
const tMental = n => T('mental', `Cálculo mental (${n} contas)`, Math.max(3, Math.round(n / 2.5)), { n });
const tMisto = (n, calc, materias, titulo) => T('misto', titulo || `${n} questões misturadas`, Math.round(n * 1.8), { n, calc, materias });

export async function buildSession(date) {
  tid = 0;
  const mode = dayMode(date);
  const queue = await lessonQueue();
  const quota = lessonQuota(date, queue.length);
  const L = queue.slice(0, quota);
  const blocks = [];
  const m = await manifest();
  const hasT = (k, mats) => m.topics.some(t => t.ready && t.treino && t.treino[k] && S.unlocked[t.id] && (!mats || mats.includes(t.materia)));
  const anyG = hasT('g'), anyVF = hasT('v');
  if (mode === 'bus') {
    // ônibus = leitura mínima: sprints curtos alternando aula em trechos, flashcards e questões curtas
    // por aula: aula → (1ª do trecho: flashcards) → passo a passo guiado e certo/errado do tópico, uma vez por tópico → questões curtas
    const seen = new Set();
    const leg = (ls, extra) => { const out = []; ls.forEach((l, k) => {
      out.push(tLicao(l)); if (k === 0) out.push(tCards(12));
      const tr = (m.byId[l.topic] || {}).treino;
      if (tr && !seen.has(l.topic)) { seen.add(l.topic); if (tr.g) out.push(tGuiada(l, 2)); if (tr.v) out.push(tVF(l, 8)); }
      out.push(tQTop(l, 5, 'onibus'));
    }); return out.concat(extra); };
    const half = Math.ceil(L.length / 2);
    blocks.push({ titulo: 'Ida', sub: 'trechos curtos · ≈ 45 min', tarefas: leg(L.slice(0, half), L.length ? [] : [tCards(20), ...(anyVF ? [tVF(null, 12)] : []), tMisto(10, 'onibus')]) },
      { titulo: 'Volta', sub: 'trechos curtos · ≈ 45 min', tarefas: leg(L.slice(half), [tMental(10), tErros(8), ...(anyG && !L.length ? [tGuiada(null, 2)] : []), tMisto(8, 'onibus'), tCards(15)]) });
  } else if (mode === 'ferias') {
    const vi = vacIndex(date);
    const sim = SIM_VAC_DAYS.includes(vi);
    const first = L.slice(0, sim ? 3 : Math.ceil(L.length / 2)), rest = sim ? [] : L.slice(first.length);
    const withQ = (ls, n) => { const out = []; const seen = new Set(); for (const l of ls) { out.push(tLicao(l)); } for (const l of ls) if (!seen.has(l.topic)) { seen.add(l.topic); const tr = (m.byId[l.topic] || {}).treino; if (tr && tr.g) out.push(tGuiada(l, 3)); if (tr && tr.v) out.push(tVF(l, 10)); out.push(tQTop(l, n, 'papel')); } return out; };
    blocks.push({ titulo: 'Bloco 1 · Teoria com papel e caneta', sub: '≈ 90 min', tarefas: withQ(first, 10) });
    if (sim) blocks.push({ titulo: 'Bloco 2 · Simulado completo', sub: '3 h cronometradas · 50 questões', tarefas: [T('simulado', 'Simulado no formato da prova', 180)] });
    else {
      blocks.push({ titulo: 'Bloco 2 · Matemática intensiva', sub: '≈ 60 min', tarefas: [tMental(15), ...(hasT('g', ['mat']) ? [tGuiada(null, 4, ['mat'])] : []), tMisto(25, 'papel', ['mat'], '25 questões de Matemática')] });
      blocks.push({ titulo: 'Bloco 3 · Específicas', sub: '≈ 70 min', tarefas: [...withQ(rest, 8), ...(anyVF ? [tVF(null, 20)] : []), tMisto(20, 'papel', ['ce'], '20 questões de Específicas')] });
    }
    blocks.push({ titulo: `Bloco ${sim ? 3 : 4} · Revisão`, sub: '≈ 40 min', tarefas: [tCards(60), tErros(20), tMisto(12, 'papel', ['pt', 'info'], '12 questões: Português e Informática')] });
  } else if (mode === 'livre') {
    blocks.push({ titulo: 'Manutenção leve', sub: 'opcional · 20–30 min', tarefas: [tCards(30), tMental(10), tErros(10), tMisto(12, 'onibus')] });
  } else if (mode === 'reta') {
    const left = diffDays(date, S.settings.examDate);
    const t = [tCards(80), tErros(30)];
    if (left === 3) t.push(T('simulado', 'Último simulado completo', 180));
    else t.push(tMisto(left === 1 ? 15 : 30, 'todas'));
    t.push(T('resumos', 'Reler os resumos dos tópicos mais cobrados', 20));
    blocks.push({ titulo: left === 1 ? 'Véspera: leve e cedo para a cama' : 'Revisão final', sub: 'sem conteúdo novo', tarefas: t });
  }
  return { date, mode, vac: vacIndex(date), blocks, started: false };
}

export async function session(date = today()) {
  let s = S.sessions[date];
  const mode = dayMode(date);
  const hasLessons = s && s.blocks.some(b => b.tarefas.some(t => t.tipo === 'licao'));
  const stale = s && !s.started && (s.mode !== mode || (!hasLessons && (await lessonQueue()).length > 0 && ['bus', 'ferias'].includes(mode)));
  if (!s || stale) {
    s = await buildSession(date); S.sessions[date] = s;
    for (const k of Object.keys(S.sessions)) if (diffDays(k, date) > 14) delete S.sessions[k];
    save();
  }
  return s;
}
export function completeTask(ref) {
  if (!ref) return;
  const [date, id] = ref.split('|');
  const s = S.sessions[date]; if (!s) return;
  for (const b of s.blocks) for (const t of b.tarefas) if (t.id === id) { t.done = true; s.started = true; }
  save();
}
export function nextTask(date = today()) {
  const s = S.sessions[date]; if (!s) return null;
  for (const b of s.blocks) for (const t of b.tarefas) if (!t.done) return { t, ref: `${date}|${t.id}`, bloco: b.titulo };
  return null;
}
export function sessionProgress(date = today()) {
  const s = S.sessions[date]; if (!s) return { done: 0, total: 0 };
  const all = s.blocks.flatMap(b => b.tarefas); return { done: all.filter(t => t.done).length, total: all.length };
}
export const xpGoal = (date = today()) => ({ bus: 150, ferias: 500, livre: 60, reta: 200 }[dayMode(date)] || 100);
export function startTask(ref) { if (!ref) return; const s = S.sessions[ref.split('|')[0]]; if (s) { s.started = true; save(); } }

/* ---------- seleção de questões ---------- */
const accOf = ids => { let n = 0, ok = 0; for (const id of ids) { const o = S.q[id]; if (o) { n += o.n; ok += o.ok; } } return n ? ok / n : null; };

/* 'onibus' = curtas, sem texto-base nem conta longa; 'mental' = sem rascunho; 'papel' = as que pedem leitura/rascunho; 'todas' */
function byCalc(qs, calc, min = 1) {
  if (calc === 'onibus') { const f = qs.filter(q => q._ouv); if (f.length >= min) return f; calc = 'mental'; }
  if (calc === 'mental') { const f = qs.filter(q => q.calc !== 'papel'); return f.length >= min ? f : qs; }
  if (calc === 'papel') { const f = qs.filter(q => !q._ouv); return f.length >= min ? f : qs; }
  return qs;
}

/* questões de um tópico: erros vencidos > inéditas > mais antigas */
export async function pickTopic(topicId, n, calc = 'todas') {
  const t = await topic(topicId);
  const due = new Set(dueErrors());
  const pool = byCalc(t.questoes, calc, Math.min(n, 4));
  const r = rng(hash(topicId + today()));
  const rank = q => { const o = S.q[q.id]; return due.has(q.id) ? 0 : !o ? 1 : 2 + (o.last ? 1 / (1 + diffDays(o.last, today())) : 0); };
  return shuffle(pool, r).sort((a, b) => rank(a) - rank(b)).slice(0, n).map(q => q.id);
}

/* bloco misto intercalado: tópicos já estudados, ponderado por peso na prova e por fraqueza */
export async function pickMixed(n, calc = 'todas', materias = null, onlyStudied = true) {
  const m = await manifest();
  let cand = m.topics.filter(t => t.ready && (!materias || materias.includes(t.materia)));
  if (onlyStudied) {
    const st = cand.filter(t => S.unlocked[t.id]);
    if (st.length >= 2) cand = st;
    else cand = m.ordem.map(id => m.byId[id]).filter(t => t && t.ready && (!materias || materias.includes(t.materia))).slice(0, 4);
  }
  if (!cand.length) return [];
  const loaded = await topics(cand.map(t => t.id));
  const r = rng(hash('mix' + today() + n + (materias || []).join()) + Object.keys(S.q).length);
  const pools = loaded.map(t => {
    const meta = m.byId[t.id];
    const qs = byCalc(t.questoes, calc, 1);
    const acc = accOf(t.questoes.map(q => q.id));
    const fresh = shuffle(qs.filter(q => !S.q[q.id]), r), old = shuffle(qs.filter(q => S.q[q.id]), r).sort((a, b) => (S.q[a.id].last < S.q[b.id].last ? -1 : 1));
    return { qs: [...fresh, ...old], w: (meta.peso || 0.5) * (1.6 - (acc == null ? 0.5 : acc)) };
  }).filter(p => p.qs.length);
  const out = [];
  let guard = 0, last = null;
  while (out.length < n && pools.some(p => p.qs.length) && guard++ < 500) {
    const live = pools.filter(p => p.qs.length && (p !== last || pools.filter(x => x.qs.length).length === 1));
    const tot = live.reduce((a, p) => a + p.w, 0);
    let x = r() * tot, pk = live[0];
    for (const p of live) { x -= p.w; if (x <= 0) { pk = p; break; } }
    out.push(pk.qs.shift().id); last = pk;
  }
  return out;
}

/* tópico para treino guiado ('g') ou certo/errado ('v') quando a tarefa não fixa um: já estudado, pesado na prova e fraco */
export async function pickTreino(kind, materias = null) {
  const m = await manifest();
  let cand = m.topics.filter(t => t.ready && t.treino && t.treino[kind] && (!materias || materias.includes(t.materia)));
  const st = cand.filter(t => S.unlocked[t.id]);
  if (st.length) cand = st;
  if (!cand.length) return null;
  const r = rng(hash('treino' + kind + today() + Object.keys(kind === 'g' ? S.g : S.vf).length));
  const w = cand.map(t => { const acc = accOf(Object.keys(S.q).filter(id => id.startsWith(t.id + '-'))); return (t.peso || 0.5) * (1.6 - (acc == null ? 0.5 : acc)); });
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cand.length; i++) { x -= w[i]; if (x <= 0) return cand[i].id; }
  return cand[0].id;
}

/* simulado no formato da prova: distribuição por matéria e, nas específicas, por peso do tópico */
export async function pickSimulado() {
  const m = await manifest();
  const out = [];
  const r = rng(hash('sim' + Date.now()));
  for (const [mat, meta] of Object.entries(m.materias)) {
    const ts = m.topics.filter(t => t.ready && t.materia === mat);
    if (!ts.length) continue;
    const loaded = await topics(ts.map(t => t.id));
    const pools = loaded.map(t => ({ w: m.byId[t.id].peso || 0.5, qs: shuffle(t.questoes, r).sort((a, b) => (S.q[a.id] ? 1 : 0) - (S.q[b.id] ? 1 : 0)) }));
    const pick = [];
    let guard = 0;
    while (pick.length < meta.nProva && pools.some(p => p.qs.length) && guard++ < 400) {
      const live = pools.filter(p => p.qs.length);
      const tot = live.reduce((a, p) => a + p.w, 0);
      let x = r() * tot, pk = live[0];
      for (const p of live) { x -= p.w; if (x <= 0) { pk = p; break; } }
      pick.push(pk.qs.shift().id); pk.w *= 0.55;
    }
    out.push(...pick);
  }
  return out;
}

/* estimativa de acertos na prova por matéria (suavizada) */
export async function estimate() {
  const m = await manifest();
  const res = {}; let total = 0, answered = 0;
  for (const [mat, meta] of Object.entries(m.materias)) {
    let n = 0, ok = 0;
    for (const [id, o] of Object.entries(S.q)) { const t = m.byId[id.split('-')[0]]; if (t && t.materia === mat) { n += o.n; ok += o.ok; } }
    const acc = (ok + 1) / (n + 5); // prior: 20% (chute em 5 alternativas)
    res[mat] = { n, ok, acc: n ? ok / n : null, exp: meta.nProva * acc };
    total += res[mat].exp; answered += n;
  }
  return { res, total, answered };
}
