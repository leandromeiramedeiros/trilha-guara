/* Cálculo mental: sprints curtos de contas de prova (sem calculadora), com nível adaptativo por tipo.
   Os geradores ficam em mental-gen.js (sem DOM). Estado em S.mental = { best, tipos: { [k]: { n, ok, nivel, seq } } }. */
import { S, save, logDay } from './store.js';
import { completeTask } from './plan.js';
import { runNext, nextLabel } from './flow.js';
import { h, mount, pct, rng, hash, toast, fmtMin } from './util.js';
import { parseNum } from './treino.js';
import { TIPOS, TIPO, gerar, proximo, registrar, piores, fmt } from './mental-gen.js';

const fim = (task, back, extra) => [
  task && nextLabel() ? h('button', { class: 'btn primary block', onclick: () => runNext() }, 'Próximo: ' + nextLabel()) : null,
  extra || null,
  h('a', { class: 'btn block mt' + (task && nextLabel() ? '' : ' primary'), href: task ? '#/hoje' : back }, task ? 'Voltar ao plano' : 'Concluir')];
const resp = it => fmt(it.valor) + (it.unidade ? ' ' + it.unidade : '');

export async function viewMental(view, setTitle, params) {
  const task = params.get('task'), back = task ? '#/hoje' : '#/praticar';
  const n = Math.max(3, Math.min(30, Number(params.get('n')) || 10));
  const so = TIPO[params.get('tipo')] ? params.get('tipo') : null;
  setTitle('Cálculo mental', back);
  document.body.classList.add('focus');
  S.mental = S.mental || { best: 0, tipos: {} };
  S.mental.tipos = S.mental.tipos || {};
  const M = S.mental;
  /* reabre a tela mantendo o tamanho do sprint; a tarefa do plano só segue enquanto não foi concluída */
  const restart = (p, comTarefa = true) => {
    const q = new URLSearchParams(Object.assign({}, p || {}));
    if (params.get('n')) q.set('n', String(n));
    if (comTarefa && task) q.set('task', task);
    viewMental(view, setTitle, q);
  };

  /* ---------- tela inicial ---------- */
  const ruins = piores(M, 3);
  mount(view, h('div', { class: 'licao' },
    h('div', { class: 'card center' },
      h('h2', null, so ? TIPO[so].nome : 'Cálculo mental'),
      h('p', { class: 'muted' }, `${n} contas de prova, sem calculadora e sem relógio correndo.`),
      h('div', { class: 'row mt mt-recorde' }, h('span', { class: 'stat' }, String(M.best || 0)), h('span', { class: 'small muted' }, 'recorde de acertos de primeira'))),
    !so && ruins.length ? h('div', { class: 'card' }, h('div', { class: 'tag' }, 'Onde você mais erra'),
      ruins.map(t => h('div', { class: 'row mt-lin' }, h('span', { class: 'grow' }, t.nome), h('span', { class: 'pill bad' }, `${pct(t.ok, t.n)}%`),
        h('button', { class: 'btn sm', onclick: () => restart({ tipo: t.k }) }, 'Treinar')))) : null,
    h('div', { class: 'callout small' }, h('b', null, 'Papel e caneta: '), 'escreva a conta antes de digitar. Na prova é assim que você vai fazer.'),
    !so ? h('details', { class: 'card' }, h('summary', null, 'Treinar um tipo só'),
      h('div', { class: 'mt-tipos mt' }, TIPOS.map(t => {
        const o = M.tipos[t.k];
        return h('button', { class: 'mt-tipo', onclick: () => restart({ tipo: t.k }) }, h('span', { class: 'grow' }, t.nome),
          h('span', { class: 'small muted' }, o && o.n ? `nível ${o.nivel} · ${pct(o.ok, o.n)}%` : 'novo'));
      }))) : null,
    h('div', { class: 'sticky-actions' }, h('button', { class: 'btn primary block mt-go', onclick: () => sprint() }, 'Começar'),
      so ? h('button', { class: 'btn ghost block mt', onclick: () => restart() }, 'Misturar todos os tipos') : null)));

  /* ---------- sprint ---------- */
  function sprint() {
    const r = rng(hash('mental' + Date.now()));
    const slots = Array.from({ length: n }, () => ({ again: false }));
    const erros = new Map(), revisar = [];
    let i = 0, primeira = 0, seq = 0, ultimo = null;
    const t0 = Date.now(), bar = h('i'), box = h('div');

    function draw() {
      bar.style.width = pct(i, slots.length) + '%';
      if (i >= slots.length) return done();
      const sl = slots[i];
      const pk = sl.tipo ? { tipo: sl.tipo, nivel: (M.tipos[sl.tipo] || {}).nivel || 1 } : proximo(M, r, { evitar: ultimo, so });
      const it = gerar(pk.tipo, pk.nivel, r);
      ultimo = it.tipo;
      let feito = false;
      const fb = h('div'), actions = h('div', { class: 'sticky-actions' });
      const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', class: 'mt-in', placeholder: '?', 'aria-label': 'Sua resposta' });
      const dicaBox = h('div');
      /* "Conferir" fica logo abaixo do campo: o teclado numérico do iPhone não tem Enter e cobriria a barra de baixo */
      const conf = h('button', { class: 'btn primary block mt-go mt-conf', onclick: () => check() }, 'Conferir');
      const dicaBtn = h('button', { class: 'btn ghost sm', onclick: () => { mount(dicaBox, h('div', { class: 'callout small', html: '<b>Atalho:</b> ' + it.dica })); dicaBtn.remove(); } }, 'Dica');
      const card = h('div', { class: 'card mt-card' }, h('div', { class: 'mt-q', html: it.pergunta }),
        h('div', { class: 'mt-row' }, inp, it.unidade ? h('span', { class: 'mt-un' }, it.unidade) : null), conf, h('div', { class: 'mt-dica' }, dicaBtn), dicaBox);
      const next = () => { i++; draw(); window.scrollTo(0, 0); };
      function check() {
        if (feito) return next();
        const v = parseNum(inp.value);
        if (Number.isNaN(v)) { toast('Digite um número.'); inp.focus(); return; }
        feito = true; inp.disabled = true; dicaBtn.remove(); conf.remove(); inp.blur();
        const ok = Math.abs(v - it.valor) <= (it.tol || 0) + 1e-9 + Math.abs(it.valor) * 1e-9;
        const mudou = registrar(M, it.tipo, ok);
        if (ok) { logDay('mental'); seq++; if (!sl.again) primeira++; }
        else {
          seq = 0;
          erros.set(it.tipo, it.dica);
          revisar.push(it);
          if (!sl.again) slots.push({ again: true, tipo: it.tipo });
        }
        save();
        card.classList.add(ok ? 'mt-ok' : 'mt-bad');
        const nivelTxt = mudou > 0 ? 'Subiu de nível neste tipo.' : mudou < 0 ? 'Este tipo voltou um nível: vamos firmar a base.' : null;
        mount(fb, h('div', { class: 'explain' },
          h('div', { class: 'row mb' }, h('span', { class: 'pill ' + (ok ? 'ok' : 'bad') }, ok ? 'Certo' : 'Errou'), ok ? null : h('b', null, 'Resposta: ' + resp(it))),
          h('div', { class: 'mt-conta', html: it.conta }),
          ok ? null : h('div', { class: 'callout small mt', html: '<b>Atalho:</b> ' + it.dica }),
          ok ? null : h('p', { class: 'small muted mt' }, sl.again ? 'Anote no papel e siga.' : 'Uma parecida volta no fim do sprint.'),
          nivelTxt ? h('p', { class: 'small mt' }, nivelTxt) : null));
        const nb = h('button', { class: 'btn primary block mt-go', onclick: next }, i + 1 >= slots.length ? 'Ver resultado' : 'Próxima');
        mount(actions, nb);
        nb.focus();
      }
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
      mount(box,
        h('div', { class: 'row mb' }, h('span', { class: 'small muted' }, `${Math.min(i + 1, slots.length)}/${slots.length}`),
          h('span', { class: 'tag' }, TIPO[it.tipo].nome), sl.again ? h('span', { class: 'pill warn' }, 'de novo') : null,
          seq >= 3 ? h('span', { class: 'pill ok right' }, `${seq} seguidas`) : null),
        card, fb, actions);
      inp.focus();
    }

    function done() {
      const sec = Math.round((Date.now() - t0) / 1000);
      const recorde = !so && n === 10 && primeira > (M.best || 0); // recorde só vale no sprint padrão (10, misturado)
      if (recorde) M.best = primeira;
      save();
      if (task) completeTask(task);
      const mais = h('button', { class: 'btn block mt', onclick: () => restart(so ? { tipo: so } : null, false) }, 'Mais um sprint');
      mount(box,
        h('div', { class: 'card center' }, h('div', { class: 'stat' }, `${primeira}/${n}`), h('div', { class: 'muted' }, 'acertos de primeira'),
          h('p', { class: 'small muted mt' }, `Tempo total: ${fmtMin(sec)} · Recorde: ${M.best}`),
          recorde ? h('p', { class: 'mt' }, h('span', { class: 'pill ok' }, 'Novo recorde!')) : null),
        erros.size ? h('div', { class: 'card' }, h('div', { class: 'tag' }, 'Para treinar mais'),
          [...erros].map(([k, dica]) => h('div', { class: 'mt-lin' },
            h('div', { class: 'row' }, h('b', { class: 'grow' }, TIPO[k].nome), h('button', { class: 'btn sm', onclick: () => restart({ tipo: k }, false) }, 'Treinar só isso')),
            h('div', { class: 'small muted', html: dica })))) : h('p', { class: 'center muted' }, 'Nenhum erro. Boa!'),
        revisar.length ? h('details', { class: 'card' }, h('summary', null, `Refazer no papel (${revisar.length})`),
          h('p', { class: 'small muted mt' }, 'Copie cada conta, resolva sem olhar e depois confira.'),
          h('ol', { class: 'content' }, revisar.map(it => h('li', null, h('span', { html: it.pergunta }), ' = ', h('b', null, resp(it)),
            h('div', { class: 'small muted mt-conta', html: it.conta }))))) : null,
        fim(task, back, mais));
      window.scrollTo(0, 0);
    }

    mount(view, h('div', { class: 'licao' }, h('div', { class: 'bar mb' }, bar), box));
    draw();
  }
}
