/* Fluxo de "próximo passo": executa a tarefa do plano sem o usuário precisar escolher. */
import { today, dueErrors } from './store.js';
import { question } from './data.js';
import { session, dayMode, pickTopic, pickMixed, completeTask, startTask, nextTask } from './plan.js';
import { startQuiz } from './quiz.js';
import { toast } from './util.js';

export const ICON = { licao: '📖', cards: '🃏', qtopico: '🎯', misto: '🔀', erros: '♻️', simulado: '⏱️', resumos: '🗺️' };

export async function runTask(t, ref) {
  startTask(ref);
  const q = encodeURIComponent(ref);
  if (t.tipo === 'cards') location.hash = `#/cards?task=${q}&max=${t.max}`;
  else if (t.tipo === 'licao') location.hash = `#/l/${t.topic}/${t.lesson}?task=${q}`;
  else if (t.tipo === 'simulado') location.hash = `#/simulado?task=${q}`;
  else if (t.tipo === 'resumos') location.hash = `#/resumos?task=${q}`;
  else {
    let ids = [];
    if (t.tipo === 'qtopico') ids = await pickTopic(t.topic, t.n, t.calc);
    else if (t.tipo === 'misto') ids = await pickMixed(t.n, t.calc, t.materias || null);
    else if (t.tipo === 'erros') {
      ids = dueErrors();
      if (dayMode(today()) === 'bus') { const ok = []; for (const id of ids) { const it = await question(id); if (it && it._ouv) ok.push(id); } ids = ok; }
      ids = ids.slice(0, t.max);
    }
    if (!ids.length) { completeTask(ref); toast(t.tipo === 'erros' ? 'Nenhuma questão errada vencendo agora.' : 'Sem questões para este passo ainda.'); return runNext(); }
    startQuiz({ title: t.titulo, ids, task: ref, back: '#/hoje' });
  }
}
/* vai direto para a próxima tarefa pendente do dia; se acabou, volta para Hoje */
export async function runNext() {
  await session(today());
  const n = nextTask();
  if (!n) { if (location.hash !== '#/hoje') location.hash = '#/hoje'; else window.dispatchEvent(new HashChangeEvent('hashchange')); return; }
  return runTask(n.t, n.ref);
}
export function nextLabel() { const n = nextTask(); return n ? `${ICON[n.t.tipo] || '▶'} ${n.t.titulo}` : null; }
