import { S, save, today, doneLesson, gradeCard, dueErrors } from './store.js';
import { manifest, topic, topics } from './data.js';
import { pickTopic, completeTask } from './plan.js';
import { runNext, nextLabel } from './flow.js';
import { provasPorTopico } from './provas.js';
import { startQuiz } from './quiz.js';
import { h, pct, diffDays, shuffle, rng, hash, LETTERS, toast, mount } from './util.js';

const topicStats = (t, full) => {
  const ids = full ? full.questoes.map(q => q.id) : Object.keys(S.q).filter(id => id.startsWith(t.id + '-'));
  let n = 0, ok = 0, seen = 0;
  for (const id of ids) { const o = S.q[id]; if (o) { n += o.n; ok += o.ok; seen++; } }
  const ld = t.licoes.filter(l => S.lessons[l.id]).length;
  return { n, ok, seen, acc: n ? ok / n : null, ld, lt: t.licoes.length };
};

/* ---------- Trilha ---------- */
export async function viewTrilha(view) {
  const m = await manifest();
  const out = [h('p', { class: 'muted small' }, 'Ordem sugerida: o que mais cai e onde você mais ganha pontos vem primeiro. O número ao lado é a estimativa de questões do tópico na prova.')];
  for (const [mat, meta] of Object.entries(m.materias)) {
    const ts = m.ordem.map(id => m.byId[id]).filter(t => t && t.materia === mat);
    const done = ts.reduce((a, t) => a + t.licoes.filter(l => S.lessons[l.id]).length, 0), tot = ts.reduce((a, t) => a + t.licoes.length, 0);
    out.push(h('div', { class: 'sec-h' }, h('span', { class: 'dot ' + mat }), meta.nome, h('span', { class: 'pill right' }, `${meta.nProva} questões na prova`)));
    out.push(h('div', { class: 'bar ' + mat }, h('i', { style: { width: pct(done, tot) + '%' } })));
    out.push(h('div', { class: 'card tight list' }, ts.map(t => {
      const st = topicStats(t);
      if (!t.ready) return h('div', { class: 'item' }, h('div', { class: 'grow muted' }, t.titulo, h('div', { class: 'small' }, 'em preparação')), h('span', { class: 'pill' }, '~' + t.peso));
      return h('a', { class: 'item', href: '#/t/' + t.id },
        h('div', { class: 'grow' }, h('div', { style: { fontWeight: 600 } }, t.titulo),
          h('div', { class: 'small muted' }, `${st.ld}/${st.lt} lições · ${st.seen}/${t.nQuestoes} questões` + (st.acc != null ? ` · ${Math.round(st.acc * 100)}% acerto` : ''))),
        st.acc != null ? h('span', { class: 'pill ' + (st.acc >= .8 ? 'ok' : st.acc >= .6 ? 'warn' : 'bad') }, Math.round(st.acc * 100) + '%') : null,
        h('span', { class: 'pill' }, '~' + t.peso));
    })));
  }
  mount(view, ...out);
}

/* ---------- Tópico ---------- */
/* valores de norma que continuam sem confirmação em fonte aberta, por tópico (gerado pela conferência) */
let SEMFONTE = null;
async function semFonte(id) {
  if (!SEMFONTE) { try { const r = await fetch('data/conferir.json', { cache: 'no-cache' }); SEMFONTE = r.ok ? await r.json() : {}; } catch (e) { SEMFONTE = {}; } }
  return SEMFONTE[id] || [];
}
export async function viewTopico(view, id, setTitle) {
  const m = await manifest();
  const meta = m.byId[id];
  const t = await topic(id);
  setTitle(meta.titulo, '#/trilha');
  const st = topicStats(meta, t);
  const nCards = t.flashcards.length;
  const reais = await provasPorTopico(id);
  const sf = await semFonte(id);
  const practice = async (n, calc) => startQuiz({ title: meta.titulo, ids: await pickTopic(id, n, calc), back: '#/t/' + id });
  mount(view, 
    h('div', { class: 'row wrap mb' }, h('span', { class: 'pill ' + meta.materia }, m.materias[meta.materia].nome), h('span', { class: 'pill' }, `~${meta.peso} questão(ões) na prova`)),
    meta.conferir ? h('div', { class: 'callout small' }, 'Em conferência: os números de norma deste tópico ainda estão sendo checados na fonte oficial. As regras gerais e as questões já passaram por revisão.') : null,
    sf.length ? h('details', { class: 'card' }, h('summary', null, `${sf.length} ${sf.length === 1 ? 'número' : 'números'} de norma sem fonte aberta`), h('p', { class: 'small muted mt' }, 'O resto do tópico foi conferido na fonte. Estes valores não puderam ser checados no texto da norma (as NBR são pagas). Estude-os, mas confirme se tiver acesso à norma.'), h('ul', { class: 'content small' }, sf.map(x => h('li', null, x.texto, h('span', { class: 'muted' }, ` — apoio: ${x.base}`))))) : null,
    h('details', { class: 'card', open: st.ld === st.lt && st.lt > 0 }, h('summary', null, 'Resumo de 1 minuto'), h('div', { class: 'content' }, h('ul', null, t.resumo.map(r => h('li', { html: r }))))),
    t.mapa && t.mapa.ramos ? h('details', { class: 'card', open: true }, h('summary', null, 'Mapa visual'), h('div', { class: 'mapa' }, h('div', { class: 'mapa-c ' + meta.materia, html: t.mapa.centro }), t.mapa.ramos.map((r, k) => h('div', { class: 'mapa-r c' + (k % 6) }, h('b', { html: r.titulo }), h('ul', null, r.itens.map(x => h('li', { html: x }))))))) : null,
    h('h2', null, 'Aulas'),
    h('div', { class: 'card tight' }, t.licoes.map((l, i) => h('a', { class: 'task' + (S.lessons[l.id] ? ' done' : ''), href: `#/l/${id}/${l.id}` },
      h('span', { class: 'ck' }, S.lessons[l.id] ? '✓' : ''), h('div', { class: 'grow' }, h('div', { class: 'tt' }, `${i + 1}. ${l.titulo}`), h('div', { class: 'ts' }, `≈ ${l.min} min`)), h('span', { class: 'go' }, '›')))),
    h('h2', null, 'Praticar'),
    h('div', { class: 'card' },
      h('p', { class: 'small muted mb' }, `${st.seen} de ${t.questoes.length} questões já vistas` + (st.acc != null ? ` · ${Math.round(st.acc * 100)}% de acerto` : '')),
      h('div', { class: 'btnrow', style: { marginTop: 0 } },
        h('button', { class: 'btn primary', onclick: () => practice(8, 'onibus') }, '8 curtas (ônibus)'),
        h('button', { class: 'btn', onclick: () => practice(10, 'todas') }, '10 com rascunho')),
      h('button', { class: 'btn block mt', onclick: () => { S.unlocked[id] = true; save(); location.hash = '#/cards/' + id; } }, `Flashcards do tópico (${nCards})`)),
    reais.length ? h('details', { class: 'card' }, h('summary', null, `Como caiu em provas reais (${reais.length} questões)`), h('p', { class: 'small muted mt' }, 'A lição que cada questão real da VUNESP deixou. Toque para abrir a prova comentada.'), h('div', { class: 'list' }, reais.map(r => h('a', { class: 'item', href: `#/prova/${r.slug}?ver=1&q=${r.n}` }, h('div', { class: 'grow' }, h('div', { html: r.dica }), h('div', { class: 'small muted' }, `${r.prova} · questão ${r.n}`)))))) : null,
    t.videos && t.videos.length ? h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Videoaulas (YouTube)'), h('p', { class: 'small muted' }, 'Abrem no YouTube e usam seus dados móveis.'), h('div', { class: 'list' }, t.videos.map(v => h('a', { class: 'item', href: v.url, target: '_blank', rel: 'noopener' }, h('span', { class: 'play' }, '▶'), h('div', { class: 'grow' }, h('div', { style: { fontWeight: 600 } }, v.titulo), h('div', { class: 'small muted' }, [v.canal, v.min ? `${v.min} min` : null, v.nota].filter(Boolean).join(' · '))))))) : null,
    t.normas && t.normas.length ? h('details', { class: 'card' }, h('summary', null, 'Normas e leis de referência'), h('ul', { class: 'content' }, t.normas.map(n => h('li', { html: n })))) : null);
}

/* ---------- Lição: trechos curtos, um toque de cada vez ---------- */
const plainLen = s => s.replace(/<[^>]+>/g, '').length;
const balanced = s => { const x = s.replace(/<br\s*\/?>/gi, ''); return (x.match(/<[a-z][^>]*>/gi) || []).length === (x.match(/<\/[a-z0-9]+>/gi) || []).length; };
/* um parágrafo vira frases; frases curtas vizinhas ficam juntas (até ~150 caracteres por trecho) */
function frases(html) {
  const sents = []; let buf = '';
  for (const p of html.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý"“(<])/)) { buf = buf ? buf + ' ' + p : p; if (balanced(buf)) { sents.push(buf); buf = ''; } }
  if (buf) sents.push(buf);
  const out = [];
  for (const s of sents) { const k = out.length - 1; if (k >= 0 && plainLen(out[k]) + plainLen(s) <= 150) out[k] += ' ' + s; else out.push(s); }
  return out;
}
/* quebra o HTML de uma tela em blocos pequenos: frases, itens de lista, tabela, figura */
function trechos(html) {
  const tpl = document.createElement('template'); tpl.innerHTML = html || '';
  const out = [];
  for (const n of [...tpl.content.childNodes]) {
    if (n.nodeType === 3) { if (n.textContent.trim()) out.push(h('p', null, n.textContent.trim())); continue; }
    if (n.nodeType !== 1) continue;
    const tag = n.tagName.toLowerCase();
    if (tag === 'p' && !n.querySelector('svg,table')) for (const s of frases(n.innerHTML)) out.push(h('p', { html: s }));
    else if ((tag === 'ul' || tag === 'ol') && n.children.length > 1) {
      // itens curtos vizinhos ficam no mesmo trecho (até ~110 caracteres)
      let cur = null, len = 0;
      [...n.children].forEach((li, k) => {
        const w = li.textContent.length;
        if (!cur || len + w > 110) { cur = document.createElement(tag); if (tag === 'ol') cur.start = k + 1; out.push(cur); len = 0; }
        cur.append(li); len += w;
      });
    }
    else out.push(n);
  }
  return out;
}

export async function viewLicao(view, topicId, lessonId, setTitle, params) {
  const t = await topic(topicId);
  const l = t.licoes.find(x => x.id === lessonId);
  if (!l) { location.hash = '#/t/' + topicId; return; }
  const task = params.get('task');
  const back = task ? '#/hoje' : '#/t/' + topicId;
  setTitle(l.titulo, back);
  document.body.classList.add('focus');
  let i = 0;
  const bar = h('i'), body = h('div'), actions = h('div', { class: 'sticky-actions' });
  const nextBtn = (label, fn, disabled) => h('button', { class: 'btn primary block', disabled, onclick: fn }, label);
  const go = (k) => { i = Math.max(0, k); draw(); window.scrollTo(0, 0); };
  const TAG = { conceito: 'Conceito', exemplo: 'Exemplo resolvido', quiz: 'Teste rápido', dica: 'Olho na banca' };
  const head = s => [h('div', { class: 'row' }, i > 0 ? h('button', { class: 'btn sm ghost', 'aria-label': 'Tela anterior', onclick: () => go(i - 1) }, '‹') : null, h('div', { class: 'tag' }, `${TAG[s.t] || ''} · ${i + 1}/${l.telas.length}`)), s.titulo ? h('h2', { style: { marginTop: '4px' } }, s.titulo) : null];
  const into = el => el.scrollIntoView({ block: 'center' });

  function draw() {
    bar.style.width = pct(i, l.telas.length) + '%';
    if (i >= l.telas.length) return finish();
    const s = l.telas[i];
    if (s.t === 'conceito' || s.t === 'dica') {
      const parts = trechos(s.html);
      if (s.pontos && s.pontos.length) parts.push(h('div', { class: 'guarde' }, h('div', { class: 'tag' }, 'Guarde'), h('ul', { class: 'pontos' }, s.pontos.map(p => h('li', { html: p })))));
      const box = h('div', { class: 'content trechos' + (s.t === 'dica' ? ' callout' : '') });
      let k = 0;
      const label = () => (k < parts.length ? `Toque para continuar · ${k}/${parts.length}` : 'Continuar');
      const step = () => {
        if (k >= parts.length) return go(i + 1);
        box.querySelectorAll('.now').forEach(e => e.classList.remove('now'));
        const el = parts[k++]; el.classList.add('trecho', 'now'); box.append(el);
        if (k >= parts.length) box.classList.add('fim');
        btn.textContent = label();
        if (k > 1) into(el);
      };
      const btn = nextBtn('', step);
      box.addEventListener('click', () => { if (k < parts.length) step(); });
      mount(body, head(s), s.fig ? h('div', { class: 'content figbox', html: s.fig }) : null, box);
      mount(actions, btn);
      step();
    } else if (s.t === 'exemplo') {
      let k = 0;
      const steps = h('div');
      const btn = nextBtn('Pense no 1º passo… e toque para ver', () => {
        if (k < s.passos.length) { steps.append(h('div', { class: 'step' }, h('div', { class: 'n' }, `Passo ${k + 1}`), h('div', { class: 'content', html: s.passos[k] }))); k++; }
        else if (k === s.passos.length && s.resposta) { steps.append(h('div', { class: 'card hl' }, h('div', { class: 'tag' }, 'Resposta'), h('div', { class: 'content', html: s.resposta }))); k++; }
        else return go(i + 1);
        const leftSteps = s.passos.length - k;
        btn.textContent = leftSteps > 0 ? `Ver passo ${k + 1} de ${s.passos.length}` : (k === s.passos.length && s.resposta ? 'Ver resposta' : 'Continuar');
        into(steps.lastChild);
      });
      mount(body, head(s), h('div', { class: 'content card big', html: s.enunciado }), s.fig && !/<svg/i.test(s.enunciado) ? h('div', { class: 'content figbox', html: s.fig }) : null, steps);
      mount(actions, btn);
    } else if (s.t === 'quiz') {
      const fb = h('div');
      const cont = nextBtn('Continuar', () => go(i + 1), true);
      const alts = s.alternativas.map((a, k) => h('button', { class: 'alt', onclick: () => {
        if (!cont.disabled) return;
        alts.forEach((b, j) => { b.disabled = true; if (j === s.correta) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); });
        mount(fb, h('div', { class: 'explain content', html: (k === s.correta ? '<b>Isso.</b> ' : '<b>Quase.</b> ') + s.explicacao }));
        cont.disabled = false; into(fb);
      } }, h('span', { class: 'lt' }, LETTERS[k]), h('span', { class: 'grow', html: a })));
      mount(body, head(s), h('div', { class: 'content big', html: s.pergunta }), alts, fb);
      mount(actions, cont);
    } else go(i + 1);
  }
  async function finish() {
    doneLesson(topicId, lessonId);
    if (task) completeTask(task);
    const idx = t.licoes.indexOf(l), nx = t.licoes[idx + 1];
    mount(body, h('div', { class: 'card center' }, h('div', { class: 'stat' }, '✓'), h('h2', null, 'Lição concluída'),
      h('p', { class: 'muted' }, `Os flashcards de "${t.titulo}" entraram na sua revisão espaçada.`)));
    mount(actions,
      task ? [nextLabel() ? h('button', { class: 'btn primary block', onclick: () => runNext() }, 'Próximo: ' + nextLabel()) : null, h('a', { class: 'btn block mt', href: '#/hoje' }, 'Voltar ao plano')]
        : h('button', { class: 'btn primary block', onclick: async () => startQuiz({ title: t.titulo, ids: await pickTopic(topicId, 8, 'onibus'), back: '#/t/' + topicId }) }, 'Fixar com 8 questões'),
      !task && nx ? h('a', { class: 'btn block mt', href: `#/l/${topicId}/${nx.id}` }, 'Próxima lição: ' + nx.titulo) : null);
  }
  mount(view, h('div', { class: 'licao' }, h('div', { class: 'bar mb' }, bar), body, actions));
  draw();
}

/* ---------- Flashcards ---------- */
export async function cardQueue(max, onlyTopic) {
  const m = await manifest();
  const ids = onlyTopic ? [onlyTopic] : m.topics.filter(t => t.ready && S.unlocked[t.id]).map(t => t.id);
  const loaded = await topics(ids);
  const t0 = today(), due = [], fresh = [];
  for (const t of loaded) for (const c of t.flashcards) {
    const st = S.cards[c.id];
    const it = { c, topic: t.id, tTitulo: t.titulo, materia: m.byId[t.id].materia };
    if (!st) fresh.push(it); else if (diffDays(st.due, t0) >= 0) due.push(it);
  }
  const newToday = Object.values(S.cards).filter(c => c.first === t0).length;
  const cap = onlyTopic ? 999 : Math.max(0, S.settings.newCards - newToday);
  const r = rng(hash('cards' + t0));
  return { queue: [...shuffle(due, r), ...fresh.slice(0, cap)].slice(0, max), dueN: due.length, freshN: Math.min(fresh.length, cap) };
}

export async function viewCards(view, onlyTopic, setTitle, params) {
  const task = params.get('task');
  setTitle('Flashcards', onlyTopic ? '#/t/' + onlyTopic : task ? '#/hoje' : '#/revisao');
  document.body.classList.add('focus');
  const { queue } = await cardQueue(Number(params.get('max')) || 40, onlyTopic);
  if (!queue.length) {
    if (task) completeTask(task);
    mount(view, h('div', { class: 'card center' }, h('h2', null, 'Nada para revisar agora'), h('p', { class: 'muted' }, 'Os flashcards aparecem aqui depois que você conclui a primeira lição de um tópico, e voltam no dia certo.')), h('a', { class: 'btn primary block', href: task ? '#/hoje' : '#/revisao' }, 'Voltar'));
    return;
  }
  let i = 0, total = queue.length, doneN = 0, run = 0;
  const bar = h('i'), box = h('div');
  function draw() {
    const my = ++run;
    bar.style.width = pct(doneN, total) + '%';
    if (i >= queue.length) {
      if (task) completeTask(task);
      const nl = task ? nextLabel() : null;
      mount(box, h('div', { class: 'card center' }, h('div', { class: 'stat' }, '✓'), h('h2', null, 'Revisão feita'), h('p', { class: 'muted' }, `${doneN} cartões. Eles voltam sozinhos no intervalo certo.`)),
        nl ? h('button', { class: 'btn primary block', onclick: () => runNext() }, 'Próximo: ' + nl) : null,
        h('a', { class: 'btn block' + (nl ? ' mt' : ' primary'), href: task ? '#/hoje' : onlyTopic ? '#/t/' + onlyTopic : '#/revisao' }, nl ? 'Voltar ao plano' : 'Concluir'));
      return;
    }
    const it = queue[i];
    let open = false;
    const doGrade = g => {
      if (my !== run) return;
      const isNew = !S.cards[it.c.id];
      gradeCard(it.c.id, g);
      if (isNew) { S.cards[it.c.id].first = today(); save(); }
      if (g === 0 && !it.again) { queue.push({ ...it, again: true }); } else doneN++;
      i++; draw();
    };
    const back = h('div', { class: 'back content', hidden: true, html: it.c.verso });
    const grade = h('div', { class: 'grade', hidden: true }, [['Errei', 0], ['Difícil', 1], ['Bom', 2], ['Fácil', 3]].map(([lb, g]) => h('button', { class: 'btn g' + g, onclick: () => doGrade(g) }, lb)));
    const hint = h('p', { class: 'muted small center mt' }, 'Responda de cabeça e toque no cartão para conferir');
    const show = () => { if (open) return; open = true; back.hidden = false; grade.hidden = false; hint.hidden = true; };
    const card = h('div', { class: 'card flash', onclick: show }, h('div', { class: 'tag' }, it.tTitulo), h('div', { class: 'content', html: it.c.frente }), back);
    mount(box, card, hint, grade);
  }
  mount(view, h('div', { class: 'bar mb' }, bar), box);
  draw();
}

/* ---------- Revisão ---------- */
export async function viewRevisao(view) {
  const { dueN, freshN } = await cardQueue(999);
  const errs = dueErrors();
  const allErr = Object.values(S.q).filter(o => o.due).length;
  mount(view, 
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Flashcards'),
      h('p', { class: 'muted' }, `${dueN} para revisar hoje · ${freshN} novos`),
      h('a', { class: 'btn primary block mt', href: '#/cards' }, 'Revisar agora')),
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Caderno de erros'),
      h('p', { class: 'muted' }, `${errs.length} questões para refazer hoje · ${allErr} no caderno`),
      h('p', { class: 'small muted' }, 'Toda questão errada volta em 2, 5 e 12 dias. Sai do caderno quando você acerta duas vezes seguidas.'),
      h('button', { class: 'btn primary block mt', disabled: !errs.length, onclick: () => startQuiz({ title: 'Caderno de erros', ids: errs.slice(0, 20), back: '#/revisao' }) }, 'Refazer as de hoje'),
      h('button', { class: 'btn block mt', disabled: !allErr, onclick: () => startQuiz({ title: 'Caderno de erros (todas)', ids: shuffle(Object.keys(S.q).filter(id => S.q[id].due)).slice(0, 25), back: '#/revisao' }) }, 'Refazer qualquer uma do caderno')),
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Resumos de 1 minuto'), h('p', { class: 'muted' }, 'Releitura rápida dos tópicos que você já estudou.'), h('a', { class: 'btn block mt', href: '#/resumos' }, 'Abrir resumos')));
}

export async function viewResumos(view, setTitle, params) {
  const task = params.get('task');
  setTitle('Resumos', task ? '#/hoje' : '#/revisao');
  const m = await manifest();
  let ids = m.ordem.filter(id => m.byId[id] && m.byId[id].ready && S.unlocked[id]);
  if (!ids.length) ids = m.ordem.filter(id => m.byId[id] && m.byId[id].ready).slice(0, 6);
  const loaded = await topics(ids);
  if (task) completeTask(task);
  mount(view, ...loaded.map(t => h('details', { class: 'card' }, h('summary', null, h('span', { class: 'dot ' + m.byId[t.id].materia, style: { display: 'inline-block', marginRight: '8px' } }), t.titulo), h('div', { class: 'content' }, h('ul', null, t.resumo.map(r => h('li', { html: r })))))));
}
