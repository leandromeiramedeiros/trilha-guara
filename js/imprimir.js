/* Folhas para imprimir: caderno de treino, folha de revisão e flashcards para recortar.
   O aluno usa "Imprimir" ou "Salvar como PDF" do navegador; a paginação é só CSS (css/mod-imprimir.css). */
import { today } from './store.js';
import { topic } from './data.js';
import { completeTask } from './plan.js';
import { runNext, nextLabel } from './flow.js';
import { treino } from './treino.js';
import { h, mount, rng, hash, shuffle, parseD, pad, LETTERS } from './util.js';

/* ---------- partes puras (sem DOM) ---------- */
/* questões de rascunho primeiro (calc 'papel'), depois as demais; sorteio fixo por tópico e quantidade;
   questões do mesmo texto-base ficam juntas, na posição da primeira */
export function escolherQuestoes(questoes, n, seedStr) {
  const r = rng(hash(seedStr));
  const papel = shuffle(questoes.filter(q => q.calc === 'papel'), r);
  const resto = shuffle(questoes.filter(q => q.calc !== 'papel'), r);
  const sel = papel.concat(resto).slice(0, Math.max(0, n));
  const grupos = new Map();
  for (const q of sel) { const k = q.texto || q._texto && q._texto.id || '#' + q.id; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(q); }
  return [...grupos.values()].flat();
}
/* altura da área de conta: maior para quem precisa de papel */
export const contaClasse = q => q.calc === 'papel' ? 'pr-conta' : 'pr-conta curta';
export const dataBR = s => { const d = parseD(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
export const ERROS = ['leitura', 'montagem', 'conta', 'unidade', 'regra', 'pressa'];
export const TIPOS = [['caderno', 'Caderno de treino'], ['resumo', 'Folha de revisão'], ['flashcards', 'Flashcards']];
export const QTDS = [5, 10, 15, 20];

/* ---------- partes da folha ---------- */
const cabecalho = (t, sub, campos) => h('header', { class: 'pr-cab' },
  h('div', { class: 'pr-sub' }, sub),
  h('h1', { class: 'pr-tit', html: t.titulo }),
  h('div', { class: 'pr-campos' }, h('span', null, 'Data: ' + dataBR(today())), campos.map(c => h('span', null, c + ': ', h('i', { class: 'pr-linha' })))));

function roteiros(tr) {
  if (!tr || !tr.roteiros || !tr.roteiros.length) return null;
  return h('section', { class: 'pr-sec' }, h('h2', null, 'Roteiros de resolução'),
    h('p', { class: 'pr-nota' }, 'Como atacar cada tipo de problema. Siga os passos na ordem.'),
    tr.roteiros.map(r => h('div', { class: 'pr-rot' },
      h('div', { class: 'pr-rot-t', html: r.titulo }),
      h('div', { class: 'pr-nota', html: '<b>Reconheça:</b> ' + r.reconhecer }),
      h('ol', null, r.passos.map(p => h('li', { html: p }))),
      h('div', { class: 'pr-arm', html: '<b>Armadilha:</b> ' + r.armadilha }))));
}

function caderno(t, tr, qs) {
  const vistos = new Set();
  const corpo = [];
  qs.forEach((q, i) => {
    const x = q._texto;
    if (x && !vistos.has(x.id)) {
      vistos.add(x.id);
      corpo.push(h('div', { class: 'pr-texto' }, h('div', { class: 'pr-rot-t' }, 'Texto: ' + x.titulo), h('div', { html: x.html }), x.autoria ? h('div', { class: 'pr-nota' }, x.autoria) : null));
    }
    corpo.push(h('div', { class: 'pr-q' },
      h('div', { class: 'pr-qn' }, `Questão ${i + 1}`, q.calc === 'papel' ? h('span', { class: 'pr-selo' }, 'com conta') : null),
      x ? h('div', { class: 'pr-nota' }, 'Use o texto: ' + x.titulo) : null,
      h('div', { class: 'pr-enun', html: q.enunciado }),
      h('ol', { class: 'pr-alts' }, q.alternativas.map((a, k) => h('li', null, h('b', null, `(${LETTERS[k]}) `), h('span', { html: a })))),
      h('div', { class: contaClasse(q), 'aria-hidden': 'true' })));
  });
  const gab = qs.map((q, i) => h('div', { class: 'pr-gq' },
    h('div', { class: 'pr-qn' }, `Questão ${i + 1} · resposta ${LETTERS[q.correta]}`),
    h('div', { class: 'pr-certa', html: `<b>(${LETTERS[q.correta]})</b> ` + q.alternativas[q.correta] }),
    h('div', { class: 'pr-exp', html: q.explicacao || '' })));
  return [
    cabecalho(t, 'Caderno de treino', ['Nome', 'Início', 'Fim']),
    h('p', { class: 'pr-nota' }, 'Resolva no espaço quadriculado. Só confira o gabarito depois de terminar todas.'),
    roteiros(tr),
    h('section', { class: 'pr-sec' }, h('h2', null, `Questões (${qs.length})`), corpo),
    h('section', { class: 'pr-sec pr-quebra' }, h('h2', null, 'Gabarito e resolução passo a passo'),
      h('div', { class: 'pr-chave' }, qs.map((q, i) => h('span', null, `${i + 1}-${LETTERS[q.correta]}`))),
      gab),
    h('section', { class: 'pr-sec pr-erros' }, h('h2', null, 'Onde errei'),
      h('p', { class: 'pr-nota' }, 'Marque um X no motivo de cada erro. O motivo que mais aparece é o que treinar primeiro.'),
      h('table', { class: 'pr-tab' },
        h('thead', null, h('tr', null, h('th', null, 'questão'), ERROS.map(e => h('th', null, e)))),
        h('tbody', null, qs.map((_, i) => h('tr', null, h('td', null, String(i + 1)), ERROS.map(() => h('td')))))))];
}

function resumo(t) {
  const aulas = (t.licoes || []).map(l => ({ l, pts: (l.telas || []).filter(s => s.t === 'conceito' && s.pontos && s.pontos.length) })).filter(a => a.pts.length);
  return [
    cabecalho(t, 'Folha de revisão', ['Nome']),
    t.resumo && t.resumo.length ? h('section', { class: 'pr-sec' }, h('h2', null, 'Resumo'), h('ul', null, t.resumo.map(x => h('li', { html: x })))) : null,
    t.mapa && t.mapa.ramos ? h('section', { class: 'pr-sec pr-mapa-box' }, h('h2', null, 'Mapa visual'),
      h('div', { class: 'pr-mapa-c', html: t.mapa.centro }),
      h('div', { class: 'pr-mapa' }, t.mapa.ramos.map(r => h('div', { class: 'pr-ramo' }, h('b', { html: r.titulo }), h('ul', null, r.itens.map(x => h('li', { html: x }))))))) : null,
    aulas.length ? h('section', { class: 'pr-sec' }, h('h2', null, 'Pontos para guardar'), h('div', { class: 'pr-pontos' },
      aulas.map(({ l, pts }) => h('div', { class: 'pr-aula' }, h('h3', { html: l.titulo }),
        h('ul', null, pts.flatMap(s => s.pontos).map(p => h('li', { html: p }))))))) : null];
}

function flashcards(t) {
  const fc = t.flashcards || [];
  return [
    cabecalho(t, 'Flashcards para recortar', ['Nome']),
    h('p', { class: 'pr-nota' }, 'Recorte na linha tracejada e dobre ao meio: pergunta de um lado, resposta do outro.'),
    fc.length ? h('div', { class: 'pr-cards' }, fc.map((c, i) => h('div', { class: 'pr-card' },
      h('div', { class: 'pr-frente' }, h('span', { class: 'pr-cn' }, String(i + 1)), h('div', { html: c.frente })),
      h('div', { class: 'pr-verso', html: c.verso })))) : h('p', null, 'Este tópico ainda não tem flashcards.')];
}

/* ---------- tela ---------- */
export async function viewImprimir(view, topicId, setTitle, params) {
  const task = params.get('task'), back = task ? '#/hoje' : '#/t/' + topicId;
  const t = await topic(topicId);
  const tr = await treino(topicId).catch(() => null);
  setTitle('Imprimir: ' + t.titulo, back);
  let tipo = TIPOS.some(([k]) => k === params.get('tipo')) ? params.get('tipo') : 'caderno';
  let n = Number(params.get('n')) || 10;
  const bar = h('div', { class: 'pr-barra' }), folha = h('article', { class: 'pr-folha' });

  const chips = (items, isOn, set) => h('div', { class: 'chips' }, items.map(([k, lb]) => h('button', { class: 'chip' + (isOn(k) ? ' on' : ''), onclick: () => { set(k); draw(); } }, lb)));
  function feito() {
    completeTask(task);
    mount(bar, h('div', { class: 'card center' }, h('h2', null, 'Folha pronta'), h('p', { class: 'muted small' }, 'Bom estudo no papel. Confira o gabarito só no fim.')),
      nextLabel() ? h('button', { class: 'btn primary block', onclick: () => runNext() }, 'Próximo: ' + nextLabel()) : null,
      h('a', { class: 'btn block mt' + (nextLabel() ? '' : ' primary'), href: '#/hoje' }, 'Voltar ao plano'));
  }
  function draw() {
    const qs = tipo === 'caderno' ? escolherQuestoes(t.questoes || [], n, `pr:${topicId}:${n}`) : [];
    mount(bar,
      h('div', { class: 'card' },
        h('div', { class: 'tag' }, 'Tipo de folha'), chips(TIPOS, k => k === tipo, k => { tipo = k; }),
        tipo === 'caderno' ? [h('div', { class: 'tag mt' }, 'Questões'), chips(QTDS.map(x => [x, String(x)]), k => k === n, k => { n = k; })] : null),
      h('button', { class: 'btn primary block', onclick: () => window.print() }, 'Imprimir ou salvar em PDF'),
      h('p', { class: 'small muted center mt' }, navigator.standalone || matchMedia('(display-mode: standalone)').matches
        ? 'Se nada acontecer aqui no app instalado, abra o endereço do app no Safari (ou no computador) e imprima por lá.'
        : 'No iPhone: Compartilhar → Imprimir; no computador, Ctrl+P'),
      task ? h('button', { class: 'btn block mt', onclick: feito }, 'Já tenho a folha: marcar como feito') : null,
      h('p', { class: 'small muted mt mb' }, 'Pré-visualização:'));
    folha.className = 'pr-folha pr-t-' + tipo;
    mount(folha, tipo === 'resumo' ? resumo(t) : tipo === 'flashcards' ? flashcards(t) : caderno(t, tr, qs));
  }
  mount(view, bar, folha);
  draw();
}
