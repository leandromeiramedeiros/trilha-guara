import { dstr, addDays, diffDays } from './util.js';

const KEY = 'gc.v1';
/* férias informadas pelo aluno: 11 a 25 de janeiro de 2027 (15 dias); dá para mudar em Ajustes */
const defSettings = () => ({ examDate: '2027-02-21', vacStart: '2027-01-11', vacDays: 15, busDays: [1, 2, 3, 4, 5], theme: 'auto', newCards: 20 });
const def = () => ({ v: 1, settings: defSettings(), lessons: {}, unlocked: {}, cards: {}, q: {}, days: {}, sessions: {}, sims: [], err: {}, g: {}, vf: {}, mental: { best: 0, tipos: {} }, seenIntro: false });
/* quem abriu o app antes de as férias serem definidas tem vacStart nulo salvo: vale o padrão */
const mergeSettings = s => { const o = Object.assign(defSettings(), s); if (!o.vacStart) o.vacStart = defSettings().vacStart; return o; };

function load() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r && r.v === 1) return Object.assign(def(), r, { settings: mergeSettings(r.settings) });
  } catch (e) { /* storage indisponível */ }
  return def();
}
export let S = load();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* cheio ou bloqueado */ } }
export const today = () => dstr();

export function logDay(field, inc = 1) {
  const d = today();
  const o = S.days[d] || (S.days[d] = { q: 0, ok: 0, cards: 0, lessons: 0 });
  o[field] = (o[field] || 0) + inc;
}

/* Questões: {n, ok, s (acertos seguidos em revisão), last, due} — due != null => está no caderno de erros */
export function answerQ(id, ok) {
  const t = today();
  const o = S.q[id] || (S.q[id] = { n: 0, ok: 0, s: 0, last: null, due: null });
  o.n++; o.last = t;
  if (ok) {
    o.ok++;
    if (o.due) { o.s++; o.due = o.s >= 2 ? null : addDays(t, o.s === 1 ? 5 : 12); }
  } else { o.s = 0; o.due = addDays(t, 2); }
  logDay('q'); if (ok) logDay('ok');
  save();
}
export function dueErrors(ref = today()) {
  return Object.entries(S.q).filter(([, o]) => o.due && diffDays(o.due, ref) >= 0).sort((a, b) => a[1].due < b[1].due ? -1 : 1).map(([id]) => id);
}
export function allErrors() { return Object.entries(S.q).filter(([, o]) => o.due).map(([id]) => id); }

/* Flashcards: {ivl (dias), due} — g: 0 errei, 1 difícil, 2 bom, 3 fácil */
export function gradeCard(id, g) {
  const t = today();
  const c = S.cards[id] || (S.cards[id] = { ivl: 0, due: t });
  const left = Math.max(1, diffDays(t, S.settings.examDate) - 1);
  if (g === 0) c.ivl = 0;
  else if (g === 1) c.ivl = Math.max(1, Math.round(c.ivl * 1.2));
  else if (g === 2) c.ivl = c.ivl === 0 ? 1 : c.ivl === 1 ? 3 : Math.round(c.ivl * 2.2);
  else c.ivl = c.ivl === 0 ? 3 : Math.round(c.ivl * 3);
  c.ivl = Math.min(c.ivl, 21, left);
  c.due = addDays(t, c.ivl === 0 ? 1 : c.ivl);
  logDay('cards'); save();
}

export function doneLesson(topicId, lessonId) {
  if (!S.lessons[lessonId]) { S.lessons[lessonId] = today(); logDay('lessons'); }
  S.unlocked[topicId] = true; save();
}

export function streak() {
  let n = 0, d = today();
  const act = x => { const o = S.days[x]; return o && ((o.q || 0) + (o.cards || 0) + (o.lessons || 0) + (o.g || 0) + (o.vf || 0) + (o.mental || 0)) > 0; };
  if (!act(d)) d = addDays(d, -1);
  while (act(d)) { n++; d = addDays(d, -1); }
  return n;
}

/* XP do dia: lição 20, flashcard 1, questão 2 (+2 se certa), resolução guiada 8, certo/errado 1, cálculo mental certo 1 */
export function xp(d = today()) { const o = S.days[d]; return o ? (o.lessons || 0) * 20 + (o.cards || 0) + (o.q || 0) * 2 + (o.ok || 0) * 2 + (o.g || 0) * 8 + (o.vf || 0) + (o.mental || 0) : 0; }

export function exportData() { return JSON.stringify(S); }
export function importData(text) {
  const r = JSON.parse(text);
  if (!r || r.v !== 1 || !r.settings) throw new Error('Arquivo inválido');
  S = Object.assign(def(), r, { settings: mergeSettings(r.settings) });
  save();
}
export function resetAll() { S = def(); save(); }
