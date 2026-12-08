import { S, today } from './store.js';
import { manifest } from './data.js';
import { viewHoje, viewPraticar, viewSimulado, viewProgresso, viewAjustes, applyTheme } from './home.js';
import { viewTrilha, viewTopico, viewLicao, viewCards, viewRevisao, viewResumos } from './study.js';
import { renderQuiz, initScratch } from './quiz.js';
import { viewProvas, viewProva } from './provas.js';
import { viewGuiada, viewVF } from './treino.js';
import { viewMental } from './mental.js';
import { viewImprimir } from './imprimir.js';
import { $, h, diffDays, mount } from './util.js';

const view = $('#view'), back = $('#back'), title = $('#title');
let backTo = null;
function setTitle(t, b) { title.textContent = t; backTo = b || null; back.hidden = !backTo; }
back.onclick = () => { if (backTo) location.hash = backTo; };

const TABS = { hoje: 'Hoje', trilha: 'Trilha', praticar: 'Praticar', revisao: 'Revisão', progresso: 'Progresso' };

async function route() {
  const raw = location.hash.replace(/^#\/?/, '') || 'hoje';
  const [path, qs] = raw.split('?');
  const params = new URLSearchParams(qs || '');
  const p = path.split('/');
  document.body.classList.remove('focus');
  const tabOf = { t: 'trilha', l: 'trilha', g: 'trilha', imprimir: 'trilha', vf: 'praticar', mental: 'praticar', provas: 'praticar', prova: 'praticar', simulado: 'praticar', quiz: 'praticar', cards: 'revisao', resumos: 'revisao', ajustes: 'progresso' }[p[0]] || p[0];
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tabOf));
  setTitle(TABS[p[0]] || '', null);
  const left = diffDays(today(), S.settings.examDate);
  $('#countdown').textContent = left > 0 ? `${left} dias` : left === 0 ? 'Hoje!' : '';
  try {
    await manifest();
    switch (p[0]) {
      case 'hoje': await viewHoje(view); break;
      case 'trilha': await viewTrilha(view); break;
      case 't': await viewTopico(view, p[1], setTitle); break;
      case 'l': await viewLicao(view, p[1], p[2], setTitle, params); break;
      case 'g': await viewGuiada(view, p[1], setTitle, params); break;
      case 'vf': await viewVF(view, p[1] || 'mix', setTitle, params); break;
      case 'mental': await viewMental(view, setTitle, params); break;
      case 'imprimir': await viewImprimir(view, p[1], setTitle, params); break;
      case 'cards': await viewCards(view, p[1] || null, setTitle, params); break;
      case 'quiz': await renderQuiz(view, setTitle); break;
      case 'praticar': await viewPraticar(view); break;
      case 'provas': await viewProvas(view, setTitle, params); break;
      case 'prova': await viewProva(view, p[1], setTitle, params); break;
      case 'simulado': await viewSimulado(view, setTitle, params); break;
      case 'revisao': await viewRevisao(view); break;
      case 'resumos': await viewResumos(view, setTitle, params); break;
      case 'progresso': await viewProgresso(view); break;
      case 'ajustes': await viewAjustes(view, setTitle); break;
      default: location.hash = '#/hoje';
    }
  } catch (e) {
    console.error(e);
    mount(view, h('div', { class: 'card' }, h('b', null, 'Não foi possível carregar.'), h('p', { class: 'muted small' }, navigator.onLine && !/failed to fetch|load failed|networkerror|sem conexão/i.test(String(e.message || e)) ? String(e.message || e) : 'Você está sem internet e este conteúdo ainda não foi baixado. Em Ajustes, use “Baixar tudo agora” quando tiver conexão.'), h('a', { class: 'btn block mt', href: '#/hoje' }, 'Voltar ao início')));
  }
  window.scrollTo(0, 0);
}

applyTheme();
initScratch();
window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
