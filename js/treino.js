/* Treino interativo: resolução guiada passo a passo, certo/errado relâmpago e roteiros de resolução.
   O conteúdo vem de data/treino/<id>.json (separado do tópico; se faltar, as telas simplesmente não aparecem). */
import { S, save, today, logDay } from './store.js';
import { manifest, topic } from './data.js';
import { completeTask } from './plan.js';
import { runNext, nextLabel } from './flow.js';
import { h, mount, pct, shuffle, rng, hash, addDays, diffDays, toast } from './util.js';

const C = new Map();
/* null = o tópico não tem treino. Se o arquivo existe mas não carregou (sem rede), lança erro e NÃO guarda a falha. */
export async function treino(id) {
  if (C.has(id)) return C.get(id);
  const m = await manifest(), e = m.byId[id];
  if (!(e && e.ready && e.treino)) { C.set(id, null); return null; }
  const r = await fetch(`data/treino/${id}.json?v=${e.treino.hash}`);
  if (!r.ok) throw new Error('treino ' + r.status);
  const j = await r.json();
  C.set(id, j);
  return j;
}
/* aceita 1.234,5 | 1234.5 | 12,5 % | R$ 40 */
export function parseNum(s) {
  if (/[\/:]|\d\s*[a-zA-Z]+\s*\d/.test(String(s || ''))) return NaN; // fração, hora ou "7h15": não adivinha
  let x = String(s || '').replace(/[^\d.,-]/g, '');
  if (!x || !/\d/.test(x)) return NaN;
  if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, ''); // 1.500 = milhar; 0.125 = decimal
  return Number(x);
}
const fmtNum = v => { const [i, d] = String(v).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d ? ',' + d : ''); };
const fim = (task, back, extra) => [
  task && nextLabel() ? h('button', { class: 'btn primary block', onclick: () => runNext() }, 'Próximo: ' + nextLabel()) : null,
  extra || null,
  h('a', { class: 'btn block' + (task && nextLabel() ? ' mt' : ' primary'), href: task ? '#/hoje' : back }, task ? 'Voltar ao plano' : 'Concluir')];

/* ---------- roteiros de resolução (aparecem na página do tópico e nas folhas impressas) ---------- */
export function roteirosBox(tr) {
  if (!tr || !tr.roteiros || !tr.roteiros.length) return null;
  return h('details', { class: 'card' }, h('summary', null, `Roteiros de resolução (${tr.roteiros.length})`),
    h('p', { class: 'small muted mt' }, 'Como atacar cada tipo de problema deste tópico. Siga os passos na ordem, no papel.'),
    tr.roteiros.map(r => h('div', { class: 'roteiro' },
      h('div', { class: 'rt', html: r.titulo }),
      h('div', { class: 'small muted', html: '<b>Reconheça:</b> ' + r.reconhecer }),
      h('ol', { class: 'content' }, r.passos.map(p => h('li', { html: p }))),
      h('div', { class: 'callout small', html: '<b>Armadilha:</b> ' + r.armadilha }))));
}

/* ---------- resolução guiada ---------- */
function pickGuiadas(tr, n, only) {
  const gs = tr.guiadas || [];
  if (only) return gs.filter(g => g.id === only);
  const r = rng(hash('g' + tr.id + today()));
  const rank = g => { const o = S.g[g.id]; return !o ? 0 : 1 + (o.ok < 1 ? 0 : 1) + (o.last ? 1 / (1 + diffDays(o.last, today())) : 0); };
  return shuffle(gs, r).sort((a, b) => rank(a) - rank(b)).slice(0, n);
}

export async function viewGuiada(view, topicId, setTitle, params) {
  const task = params.get('task'), back = task ? '#/hoje' : '#/t/' + topicId;
  const h0 = location.hash;
  const t = await topic(topicId), tr = await treino(topicId); // sem rede e sem cache: o erro sobe para a rota (a tarefa não é concluída)
  if (location.hash !== h0) return; // o aluno já saiu desta tela
  setTitle('Passo a passo: ' + t.titulo, back);
  document.body.classList.add('focus');
  // só guiadas cuja questão existe na versão do tópico que o app carregou
  const queue = tr ? pickGuiadas({ ...tr, guiadas: (tr.guiadas || []).filter(g => t.qById[g.q]) }, Math.max(1, Number(params.get('n')) || 3), params.get('g')) : [];
  if (!queue.length) { if (task) completeTask(task); mount(view, h('div', { class: 'card center' }, h('h2', null, 'Sem resolução guiada aqui ainda'), h('p', { class: 'muted' }, 'Este tópico ainda não tem questões com passo a passo interativo.')), fim(task, back)); return; }
  let gi = 0, feitos = 0, somaOk = 0;
  const bar = h('i');

  function run() {
    bar.style.width = pct(gi, queue.length) + '%';
    if (gi >= queue.length) return done();
    const g = queue[gi], q = t.qById[g.q];
    const rot = g.roteiro ? (tr.roteiros || []).find(r => r.id === g.roteiro) : null;
    let k = 0, miss = 0, certos = 0, hinted = false;
    const trail = h('div'), stage = h('div'), actions = h('div', { class: 'sticky-actions' });
    const head = h('div', { class: 'tag' });

    function step() {
      head.textContent = `Questão ${gi + 1}/${queue.length} · passo ${Math.min(k + 1, g.passos.length)} de ${g.passos.length}`;
      if (k >= g.passos.length) return close();
      const p = g.passos[k];
      miss = 0; hinted = false;
      const fb = h('div');
      const dica = p.dica ? h('button', { class: 'btn ghost sm', onclick: () => { hinted = true; mount(fb, h('div', { class: 'callout small', html: '<b>Dica:</b> ' + p.dica })); } }, 'Preciso de uma dica') : null;
      const resolve = (ok, answerHtml) => {
        if (ok && miss === 0 && !hinted) certos++;
        trail.append(h('div', { class: 'step' + (ok && miss === 0 ? '' : ' redo') }, h('div', { class: 'n' }, `Passo ${k + 1}`), h('div', { class: 'small muted', html: p.pergunta }), h('div', { class: 'content', html: `<b>${answerHtml}</b>` }), h('div', { class: 'content small', html: p.explica })));
        k++; mount(stage); mount(actions, h('button', { class: 'btn primary block', onclick: () => { step(); } }, k >= g.passos.length ? 'Fechar a questão' : 'Próximo passo'));
        trail.lastChild.scrollIntoView({ block: 'center' });
      };
      const wrong = () => { miss++; mount(fb, h('div', { class: 'callout small', html: miss === 1 ? '<b>Ainda não.</b> ' + (p.dica || 'Releia o enunciado e tente de novo.') : '<b>Veja como é:</b> ' + p.explica })); };
      if (p.tipo === 'escolha') {
        const ord = shuffle(p.opcoes.map((_, i) => i), rng(hash(g.id + k + today())));
        const btns = ord.map(i => h('button', { class: 'alt', onclick: e => {
          if (i === p.correta) return resolve(true, p.opcoes[i]);
          e.currentTarget.classList.add('wrong'); e.currentTarget.disabled = true; wrong();
          if (miss >= 2) resolve(false, p.opcoes[p.correta]);
        } }, h('span', { class: 'grow', html: p.opcoes[i] })));
        mount(stage, h('div', { class: 'content big', html: p.pergunta }), btns, fb, dica);
        mount(actions);
      } else {
        const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', autocorrect: 'off', enterkeyhint: 'done', class: 'num', placeholder: 'sua resposta', 'aria-label': 'Sua resposta' });
        const check = () => {
          const v = parseNum(inp.value);
          if (Number.isNaN(v)) { toast('Digite um número.'); return; }
          if (Math.abs(v - p.valor) <= (p.tol || 0) + Math.abs(p.valor) * 1e-6 + 1e-9) return resolve(true, fmtNum(p.valor) + (p.unidade ? ' ' + p.unidade : ''));
          wrong(); inp.select();
          if (miss >= 2) resolve(false, fmtNum(p.valor) + (p.unidade ? ' ' + p.unidade : ''));
        };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
        // "Conferir" fica logo abaixo do campo: o teclado numérico do iPhone não tem Enter e cobriria um botão no rodapé
        mount(stage, h('div', { class: 'content big', html: p.pergunta }), h('div', { class: 'row numrow' }, inp, p.unidade ? h('span', { class: 'muted' }, p.unidade) : null),
          h('button', { class: 'btn primary block', onclick: check }, 'Conferir'), fb, dica);
        mount(actions);
      }
    }
    function close() {
      const frac = certos / g.passos.length;
      S.g[g.id] = { n: ((S.g[g.id] || {}).n || 0) + 1, ok: frac, last: today() }; logDay('g'); save();
      feitos++; somaOk += frac;
      mount(stage, h('div', { class: 'card hl' }, h('div', { class: 'tag' }, 'Fechando'), h('div', { class: 'content', html: g.fecho }), h('p', { class: 'mt' }, h('span', { class: 'pill ok' }, 'Resposta'), ' ', h('span', { html: q.alternativas[q.correta] })),
        h('p', { class: 'small muted' }, `${certos} de ${g.passos.length} passos certos de primeira.` + (frac < 1 ? ' Esta questão volta em outra rodada.' : ''))));
      mount(actions, h('button', { class: 'btn primary block', onclick: () => { gi++; run(); window.scrollTo(0, 0); } }, gi + 1 >= queue.length ? 'Concluir' : 'Próxima questão'));
      stage.scrollIntoView({ block: 'center' });
    }
    mount(view, h('div', { class: 'licao' }, h('div', { class: 'bar mb' }, bar), head,
      h('details', { class: 'card', open: true }, h('summary', null, 'Enunciado'), h('div', { class: 'content mt', html: q.enunciado })),
      rot ? h('details', { class: 'card' }, h('summary', null, 'Roteiro: ' + rot.titulo), h('ol', { class: 'content' }, rot.passos.map(x => h('li', { html: x })))) : null,
      trail, stage, actions));
    step();
  }
  function done() {
    if (task) completeTask(task);
    mount(view, h('div', { class: 'card center' }, h('div', { class: 'stat' }, '✓'), h('h2', null, 'Passo a passo concluído'),
      h('p', { class: 'muted' }, `${feitos} ${feitos === 1 ? 'questão resolvida' : 'questões resolvidas'} · ${pct(somaOk, feitos)}% dos passos certos de primeira.`),
      h('p', { class: 'small muted' }, 'Agora tente uma parecida sozinho, no papel, seguindo o mesmo roteiro.')), fim(task, back));
  }
  run();
}

/* ---------- certo ou errado ---------- */
async function vfPool(topicId) {
  const m = await manifest();
  const ids = topicId && topicId !== 'mix' ? [topicId] : m.topics.filter(t => t.ready && t.treino && t.treino.v && S.unlocked[t.id]).map(t => t.id);
  const out = []; let falhou = 0;
  for (const id of ids) { const tr = await treino(id).catch(() => { falhou++; return null; }); if (tr && tr.vf) for (const v of tr.vf) out.push({ v, topico: m.byId[id].titulo, materia: m.byId[id].materia }); }
  if (!out.length && falhou) throw new Error('Sem conexão: este treino ainda não foi baixado.'); // não é "sem afirmações": a tarefa fica pendente
  return out;
}
export async function viewVF(view, topicId, setTitle, params) {
  const task = params.get('task'), back = task ? '#/hoje' : topicId && topicId !== 'mix' ? '#/t/' + topicId : '#/praticar';
  const h0 = location.hash;
  const pool = await vfPool(topicId);
  if (location.hash !== h0) return;
  setTitle('Certo ou errado', back);
  document.body.classList.add('focus');
  const t0 = today(), r = rng(hash('vf' + (topicId || 'mix') + t0 + Object.keys(S.vf).length));
  const rank = it => { const o = S.vf[it.v.id]; return o && o.due && diffDays(o.due, t0) >= 0 ? 0 : !o ? 1 : 2 + (o.last ? 1 / (1 + diffDays(o.last, t0)) : 0); };
  const queue = shuffle(pool, r).sort((a, b) => rank(a) - rank(b)).slice(0, Math.max(1, Number(params.get('n')) || 10));
  if (!queue.length) { if (task) completeTask(task); mount(view, h('div', { class: 'card center' }, h('h2', null, 'Sem afirmações aqui ainda'), h('p', { class: 'muted' }, 'O certo/errado aparece depois da primeira aula de um tópico que tenha esse treino.')), fim(task, back)); return; }
  let i = 0, ok = 0, streak = 0, best = 0;
  const total = queue.length, bar = h('i'), box = h('div', { class: 'licao' });
  function draw() {
    bar.style.width = pct(i, queue.length) + '%';
    if (i >= queue.length) return done();
    const it = queue[i], v = it.v;
    const fb = h('div'), actions = h('div', { class: 'sticky-actions' });
    const answer = val => {
      const right = val === v.certo;
      const o = S.vf[v.id] || (S.vf[v.id] = { n: 0, ok: 0 });
      o.last = t0; if (!it.again) { o.n++; if (right) { o.ok++; o.due = null; } else o.due = addDays(t0, 2); } // a repetição da mesma rodada não apaga a revisão marcada
      logDay('vf'); save();
      if (right) { if (!it.again) ok++; streak++; best = Math.max(best, streak); } else { streak = 0; if (!it.again) queue.push({ ...it, again: true }); }
      card.classList.add(right ? 'ok' : 'bad');
      mount(fb, h('div', { class: 'explain' }, h('div', { class: 'row mb' }, h('span', { class: 'pill ' + (right ? 'ok' : 'bad') }, right ? 'Isso' : 'Errou'), h('b', null, v.certo ? 'A afirmação está CERTA' : 'A afirmação está ERRADA')), h('div', { class: 'content', html: v.porque })));
      mount(actions, h('button', { class: 'btn primary block', onclick: () => { i++; draw(); window.scrollTo(0, 0); } }, i + 1 >= queue.length ? 'Ver resultado' : 'Próxima'));
    };
    const card = h('div', { class: 'card vf' }, h('div', { class: 'tag' }, it.topico), h('div', { class: 'content big', html: v.afirmacao }));
    mount(actions, h('div', { class: 'grade two' }, h('button', { class: 'btn g0', onclick: () => answer(false) }, '✗ Errado'), h('button', { class: 'btn g3', onclick: () => answer(true) }, '✓ Certo')));
    mount(box, h('div', { class: 'row mb' }, h('span', { class: 'small muted' }, `${Math.min(i + 1, queue.length)}/${queue.length}`), streak >= 3 ? h('span', { class: 'pill ok right' }, `${streak} seguidas`) : null), card, fb, actions);
  }
  function done() {
    if (task) completeTask(task);
    mount(box, h('div', { class: 'card center' }, h('div', { class: 'stat' }, `${ok}/${total}`), h('div', { class: 'muted' }, `${pct(ok, total)}% de primeira · melhor sequência: ${best}`),
      h('p', { class: 'small muted mt' }, 'As que você errou voltam em 2 dias.')), fim(task, back, task ? null : h('button', { class: 'btn block', onclick: () => { viewVF(view, topicId, setTitle, params); } }, 'Mais uma rodada')));
  }
  mount(view, h('div', { class: 'bar mb' }, bar), box);
  draw();
}
