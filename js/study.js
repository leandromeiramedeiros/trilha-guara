import { S, save, today, doneLesson, gradeCard, dueErrors } from './store.js';
import { manifest, topic, topics } from './data.js';
import { pickTopic, completeTask } from './plan.js';
import { runNext, nextLabel } from './flow.js';
import { provasPorTopico } from './provas.js';
import { startQuiz } from './quiz.js';
import { canSpeak, say, stop, wait, toSpeech, telaSpeech, setRate } from './speech.js';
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
export async function viewTopico(view, id, setTitle) {
  const m = await manifest();
  const meta = m.byId[id];
  const t = await topic(id);
  setTitle(meta.titulo, '#/trilha');
  const st = topicStats(meta, t);
  const nCards = t.flashcards.length;
  const reais = await provasPorTopico(id);
  const practice = async (n, calc) => startQuiz({ title: meta.titulo, ids: await pickTopic(id, n, calc), back: '#/t/' + id });
  mount(view, 
    h('div', { class: 'row wrap mb' }, h('span', { class: 'pill ' + meta.materia }, m.materias[meta.materia].nome), h('span', { class: 'pill' }, `~${meta.peso} questão(ões) na prova`)),
    h('details', { class: 'card', open: st.ld === st.lt && st.lt > 0 }, h('summary', null, 'Resumo de 1 minuto'), h('div', { class: 'content' }, h('ul', null, t.resumo.map(r => h('li', { html: r }))))),
    t.mapa && t.mapa.ramos ? h('details', { class: 'card', open: true }, h('summary', null, 'Mapa visual'), h('div', { class: 'mapa' }, h('div', { class: 'mapa-c ' + meta.materia, html: t.mapa.centro }), t.mapa.ramos.map((r, k) => h('div', { class: 'mapa-r c' + (k % 6) }, h('b', { html: r.titulo }), h('ul', null, r.itens.map(x => h('li', { html: x }))))))) : null,
    h('h2', null, 'Aulas'),
    h('div', { class: 'card tight' }, t.licoes.map((l, i) => h('a', { class: 'task' + (S.lessons[l.id] ? ' done' : ''), href: `#/l/${id}/${l.id}` },
      h('span', { class: 'ck' }, S.lessons[l.id] ? '✓' : ''), h('div', { class: 'grow' }, h('div', { class: 'tt' }, `${i + 1}. ${l.titulo}`), h('div', { class: 'ts' }, `≈ ${l.min} min`)), h('span', { class: 'go' }, '›')))),
    h('h2', null, 'Praticar'),
    h('div', { class: 'card' },
      h('p', { class: 'small muted mb' }, `${st.seen} de ${t.questoes.length} questões já vistas` + (st.acc != null ? ` · ${Math.round(st.acc * 100)}% de acerto` : '')),
      h('div', { class: 'btnrow', style: { marginTop: 0 } },
        h('button', { class: 'btn primary', onclick: () => practice(8, 'onibus') }, '8 faladas (ônibus)'),
        h('button', { class: 'btn', onclick: () => practice(10, 'todas') }, '10 com rascunho')),
      h('button', { class: 'btn block mt', onclick: () => { S.unlocked[id] = true; save(); location.hash = '#/cards/' + id; } }, `Flashcards do tópico (${nCards})`)),
    reais.length ? h('details', { class: 'card' }, h('summary', null, `Como caiu em provas reais (${reais.length} questões)`), h('p', { class: 'small muted mt' }, 'A lição que cada questão real da VUNESP deixou. Toque para abrir a prova comentada.'), h('div', { class: 'list' }, reais.map(r => h('a', { class: 'item', href: `#/prova/${r.slug}?ver=1&q=${r.n}` }, h('div', { class: 'grow' }, h('div', { html: r.dica }), h('div', { class: 'small muted' }, `${r.prova} · questão ${r.n}`)))))) : null,
    t.videos && t.videos.length ? h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Videoaulas (YouTube)'), h('p', { class: 'small muted' }, 'Abrem no YouTube e usam seus dados móveis.'), h('div', { class: 'list' }, t.videos.map(v => h('a', { class: 'item', href: v.url, target: '_blank', rel: 'noopener' }, h('span', { class: 'play' }, '▶'), h('div', { class: 'grow' }, h('div', { style: { fontWeight: 600 } }, v.titulo), h('div', { class: 'small muted' }, [v.canal, v.min ? `${v.min} min` : null, v.nota].filter(Boolean).join(' · '))))))) : null,
    t.normas && t.normas.length ? h('details', { class: 'card' }, h('summary', null, 'Normas e leis de referência'), h('ul', { class: 'content' }, t.normas.map(n => h('li', { html: n })))) : null);
}

/* ---------- Lição (ouvir ou ler) ---------- */
const figOf = s => s.fig || ((s.html || s.enunciado || s.pergunta || '').match(/<svg[\s\S]*?<\/svg>/i) || [])[0] || null;
const RATES = [0.85, 1, 1.15, 1.3, 1.5];

export async function viewLicao(view, topicId, lessonId, setTitle, params) {
  const t = await topic(topicId);
  const l = t.licoes.find(x => x.id === lessonId);
  if (!l) { location.hash = '#/t/' + topicId; return; }
  const task = params.get('task');
  const back = task ? '#/hoje' : '#/t/' + topicId;
  setTitle(l.titulo, back);
  document.body.classList.add('focus');
  let i = 0, run = 0, playing = false;
  const starters = { play: null };
  let mode = canSpeak && S.settings.listen !== false ? 'ouvir' : 'ler';
  const bar = h('i'), body = h('div'), actions = h('div', { class: 'sticky-actions' });
  const modeBox = h('div', { class: 'chips mb' });
  const drawMode = () => mount(modeBox, canSpeak ? [['ouvir', '🔊 Ouvir'], ['ler', 'Ler']].map(([k, lb]) => h('button', { class: 'chip' + (mode === k ? ' on' : ''), onclick: () => { if (mode === k) return; mode = k; S.settings.listen = k === 'ouvir'; save(); drawMode(); draw(); } }, lb)) : null);
  const nextBtn = (label, fn, disabled) => h('button', { class: 'btn primary block', disabled, onclick: fn }, label);
  const go = (k) => { i = Math.max(0, k); draw(); window.scrollTo(0, 0); };
  const TAG = { conceito: 'Conceito', exemplo: 'Exemplo resolvido', quiz: 'Teste rápido', dica: 'Olho na banca' };
  const head = s => [h('div', { class: 'tag' }, `${TAG[s.t] || ''} · ${i + 1}/${l.telas.length}`), s.titulo ? h('h2', { style: { marginTop: '4px' } }, s.titulo) : null];

  function draw() {
    stop(); run++; playing = false;
    bar.style.width = pct(i, l.telas.length) + '%';
    if (i >= l.telas.length) return finish();
    return mode === 'ouvir' ? drawListen(l.telas[i]) : drawRead(l.telas[i]);
  }

  /* --- modo ler --- */
  function drawRead(s) {
    if (s.t === 'conceito' || s.t === 'dica') {
      mount(body, head(s), h('div', { class: 'content' + (s.t === 'dica' ? ' callout' : ''), html: s.html }), s.fig ? h('div', { class: 'content', html: s.fig }) : null);
      mount(actions, nextBtn('Continuar', () => go(i + 1)));
    } else if (s.t === 'exemplo') {
      let k = 0;
      const steps = h('div');
      const btn = nextBtn('Pense no 1º passo… e toque para ver', () => {
        if (k < s.passos.length) { steps.append(h('div', { class: 'step' }, h('div', { class: 'n' }, `Passo ${k + 1}`), h('div', { class: 'content', html: s.passos[k] }))); k++; }
        else if (k === s.passos.length && s.resposta) { steps.append(h('div', { class: 'card hl' }, h('div', { class: 'tag' }, 'Resposta'), h('div', { class: 'content', html: s.resposta }))); k++; }
        else return go(i + 1);
        const leftSteps = s.passos.length - k;
        btn.textContent = leftSteps > 0 ? `Ver passo ${k + 1} de ${s.passos.length}` : (k === s.passos.length && s.resposta ? 'Ver resposta' : 'Continuar');
        steps.lastChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      mount(body, head(s), h('div', { class: 'content card', html: s.enunciado }), s.fig ? h('div', { class: 'content', html: s.fig }) : null, steps);
      mount(actions, btn);
    } else if (s.t === 'quiz') {
      const fb = h('div');
      const cont = nextBtn('Continuar', () => go(i + 1), true);
      const alts = s.alternativas.map((a, k) => h('button', { class: 'alt', onclick: () => {
        if (!cont.disabled) return;
        alts.forEach((b, j) => { b.disabled = true; if (j === s.correta) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); });
        mount(fb, h('div', { class: 'explain content', html: (k === s.correta ? '<b>Isso.</b> ' : '<b>Quase.</b> ') + s.explicacao }));
        cont.disabled = false;
      } }, h('span', { class: 'lt' }, LETTERS[k]), h('span', { class: 'grow', html: a })));
      mount(body, head(s), h('div', { class: 'content', html: s.pergunta }), alts, fb);
      mount(actions, cont);
    }
  }

  /* --- modo ouvir: narração + palavras-chave grandes + figura; avança sozinho --- */
  function drawListen(s) {
    const fig = figOf(s);
    const stage = h('div');
    let reveal = () => {}, answered = null, onPick = null;
    if (s.t === 'conceito' || s.t === 'dica') {
      mount(stage, s.pontos && s.pontos.length ? h('ul', { class: 'pontos' }, s.pontos.map(p => h('li', { html: p }))) : (fig ? null : h('div', { class: 'content', html: s.html })), fig ? h('div', { class: 'content figbox', html: fig }) : null);
    } else if (s.t === 'exemplo') {
      const steps = h('div');
      reveal = k => { if (k < s.passos.length) steps.append(h('div', { class: 'step' }, h('div', { class: 'n' }, `Passo ${k + 1}`), h('div', { class: 'content', html: s.passos[k] }))); else steps.append(h('div', { class: 'card hl' }, h('div', { class: 'tag' }, 'Resposta'), h('div', { class: 'content', html: s.resposta }))); steps.lastChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
      mount(stage, h('div', { class: 'content card big', html: s.enunciado }), fig && !/<svg/i.test(s.enunciado) ? h('div', { class: 'content figbox', html: fig }) : null, steps);
    } else if (s.t === 'quiz') {
      const fb = h('div');
      const alts = s.alternativas.map((a, k) => h('button', { class: 'alt', onclick: () => { if (answered != null) return; answered = k; onPick && onPick(); } }, h('span', { class: 'lt' }, LETTERS[k]), h('span', { class: 'grow', html: a })));
      reveal = () => { alts.forEach((b, j) => { b.disabled = true; if (j === s.correta) b.classList.add('right'); else if (j === answered) b.classList.add('wrong'); }); mount(fb, h('div', { class: 'explain content', html: s.explicacao })); };
      mount(stage, h('div', { class: 'content big', html: s.pergunta }), alts, fb);
    }
    const playBtn = h('button', { class: 'btn primary pp', onclick: () => (playing ? halt() : play()) }, '▶ Ouvir');
    const upd = () => { playBtn.textContent = playing ? '❚❚ Pausar' : '▶ Ouvir'; };
    const halt = () => { run++; playing = false; stop(); upd(); };
    const rateBtn = h('button', { class: 'btn', onclick: () => { const r = RATES[(RATES.indexOf(S.settings.rate || 1) + 1) % RATES.length]; setRate(r); rateBtn.textContent = r + '×'; if (playing) { halt(); play(); } } }, (S.settings.rate || 1) + '×');
    async function play() {
      const my = ++run; playing = true; upd();
      const alive = () => my === run;
      let ok = true;
      if (s.t === 'conceito' || s.t === 'dica') ok = await say(telaSpeech(s), { audio: s.audio });
      else if (s.t === 'exemplo') {
        ok = await say(s.fala || toSpeech(s.enunciado));
        if (ok && alive()) ok = await wait(2500);
        for (let k = 0; ok && alive() && k < s.passos.length; k++) { reveal(k); ok = await say((s.falaPassos && s.falaPassos[k]) || toSpeech(`Passo ${k + 1}. ${s.passos[k]}`)); }
        if (ok && alive()) { reveal(s.passos.length); ok = await say(s.falaResposta || toSpeech('Resposta: ' + s.resposta)); }
      } else if (s.t === 'quiz') {
        ok = await say(s.fala || toSpeech(`${s.pergunta}. ${s.alternativas.map((a, k) => `${LETTERS[k]}: ${a}`).join('. ')}`));
        if (ok && alive() && answered == null) ok = await Promise.race([wait(6000), new Promise(r => { onPick = () => r(true); })]);
        if (ok && alive()) { reveal(); ok = await say(s.falaResposta || toSpeech(`A resposta é: ${s.alternativas[s.correta]}. ${s.explicacao}`)); }
      }
      if (!alive()) return;
      playing = false; upd();
      if (!ok) return;
      if (!(await wait(700)) || !alive()) return;
      i++; draw(); window.scrollTo(0, 0);
      if (i < l.telas.length && mode === 'ouvir' && starters.play) starters.play();
    }
    mount(body, head(s), stage);
    mount(actions, h('div', { class: 'player' },
      h('button', { class: 'btn', 'aria-label': 'Tela anterior', disabled: i === 0, onclick: () => go(i - 1) }, '⏮'), playBtn,
      h('button', { class: 'btn', 'aria-label': 'Próxima tela', onclick: () => go(i + 1) }, '⏭'), rateBtn));
    starters.play = play;
  }
  async function finish() {
    stop();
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
  mount(view, modeBox, h('div', { class: 'bar mb' }, bar), body, actions);
  drawMode(); draw();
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
  let hf = canSpeak && S.settings.handsFree !== false;
  const bar = h('i'), box = h('div');
  const hfBox = h('div', { class: 'chips mb' });
  const drawHf = () => mount(hfBox, canSpeak ? [[true, '🔊 Mãos livres'], [false, 'Manual']].map(([k, lb]) => h('button', { class: 'chip' + (hf === k ? ' on' : ''), onclick: () => { if (hf === k) return; hf = k; S.settings.handsFree = k; save(); drawHf(); draw(); } }, lb)) : null);
  function draw() {
    stop(); const my = ++run;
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
    const grade = hf
      ? h('div', { class: 'grade two', hidden: true }, h('button', { class: 'btn g0', onclick: () => doGrade(0) }, '✗ Não sabia'), h('button', { class: 'btn g3', onclick: () => doGrade(2) }, '✓ Sabia'))
      : h('div', { class: 'grade', hidden: true }, [['Errei', 0], ['Difícil', 1], ['Bom', 2], ['Fácil', 3]].map(([lb, g]) => h('button', { class: 'btn g' + g, onclick: () => doGrade(g) }, lb)));
    const hint = h('p', { class: 'muted small center mt' }, hf ? 'Ouça, responda de cabeça e toque em Sabia / Não sabia' : 'Responda de cabeça e toque para conferir');
    const show = () => { if (open) return; open = true; back.hidden = false; grade.hidden = false; hint.hidden = true; };
    const card = h('div', { class: 'card flash', onclick: show }, h('div', { class: 'tag' }, it.tTitulo), h('div', { class: 'content', html: it.c.frente }), back);
    mount(box, card, hint, grade);
    if (hf) (async () => {
      if (!(await say(toSpeech(it.c.frente))) || my !== run) return;
      if (!(await wait(3500)) || my !== run) return;
      show();
      if (!(await say(toSpeech(it.c.verso))) || my !== run) return;
      if (!(await wait(7000)) || my !== run) return;
      doGrade(1); // sem toque: conta como "difícil" e o cartão volta logo
    })();
  }
  mount(view, hfBox, h('div', { class: 'bar mb' }, bar), box);
  drawHf(); draw();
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
