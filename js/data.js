let M = null;
const T = new Map();

export async function manifest() {
  if (M) return M;
  const r = await fetch('data/manifest.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('manifest ' + r.status);
  M = await r.json();
  M.byId = Object.fromEntries(M.topics.map(t => [t.id, t]));
  return M;
}
export const topicOf = id => id.split('-')[0];
const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
/* questão curta, boa para o ônibus? (critério automático: sem texto-base, tabela, figura ou conta longa) */
export function listenable(q) {
  if (q.texto || q.calc === 'papel' || /<table|<svg/i.test(q.enunciado)) return false;
  return plain(q.enunciado).length <= 380 && q.alternativas.every(a => plain(a).length <= 85);
}

export async function topic(id) {
  if (T.has(id)) return T.get(id);
  const m = await manifest();
  const e = m.byId[id];
  if (!e || !e.ready) throw new Error('Tópico indisponível: ' + id);
  const r = await fetch(`data/topics/${id}.json?v=${e.hash}`);
  if (!r.ok) throw new Error('topic ' + r.status);
  const j = await r.json();
  if (e.treino) fetch(`data/treino/${id}.json?v=${e.treino.hash}`).catch(() => {}); // deixa o treino do tópico no cache offline
  const tx = Object.fromEntries((j.textos || []).map(x => [x.id, x]));
  for (const q of j.questoes) if (q.texto && tx[q.texto]) q._texto = tx[q.texto];
  for (const q of j.questoes) q._ouv = listenable(q);
  j.qById = Object.fromEntries(j.questoes.map(q => [q.id, q]));
  T.set(id, j);
  return j;
}
export async function question(qid) {
  try { const t = await topic(topicOf(qid)); return t.qById[qid] || null; } catch (e) { return null; }
}
export async function topics(ids) { return (await Promise.all(ids.map(i => topic(i).catch(() => null)))).filter(Boolean); }

/* baixa tudo para uso offline (o service worker guarda em cache) */
export async function warmAll(cb) {
  const m = await manifest();
  const ready = m.topics.filter(t => t.ready);
  let n = 0;
  const get = u => fetch(u).then(r => r.ok, () => false); // busca direto (não a cópia em memória) para o service worker guardar
  for (const t of ready) {
    const ok1 = await get(`data/topics/${t.id}.json?v=${t.hash}`);
    const ok2 = !t.treino || await get(`data/treino/${t.id}.json?v=${t.treino.hash}`);
    if (ok1 && ok2) n++;
    cb && cb(n, ready.length);
  }
  return n;
}
