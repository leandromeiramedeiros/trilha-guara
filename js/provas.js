/* Provas reais da VUNESP comentadas: o aluno abre o PDF oficial, marca a folha de respostas aqui,
   e o app corrige pelo gabarito oficial e mostra a resolução de cada questão. */
import { S, save, today } from './store.js';
import { manifest } from './data.js';
import { completeTask } from './plan.js';
import { h, mount, pct, fmtDate, toast, passoAPasso } from './util.js';

let IDX = null;
const cache = new Map();
let PT = null;
/* dicas das questões reais agrupadas por tópico do edital */
export async function provasPorTopico(id) {
  if (!PT) { try { const r = await fetch('data/provas/por-topico.json', { cache: 'no-cache' }); PT = r.ok ? await r.json() : {}; } catch (e) { PT = {}; } }
  return PT[id] || [];
}
export async function provasIndex() {
  if (IDX) return IDX;
  try { const r = await fetch('data/provas/index.json', { cache: 'no-cache' }); IDX = r.ok ? await r.json() : []; } catch (e) { IDX = []; }
  return IDX;
}
async function prova(slug) {
  if (cache.has(slug)) return cache.get(slug);
  const r = await fetch(`data/provas/${slug}.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error('Prova indisponível');
  const j = await r.json(); cache.set(slug, j); return j;
}
const st = slug => { S.provas = S.provas || {}; return S.provas[slug] || (S.provas[slug] = { ans: {}, start: null, end: null, done: false }); };
const MAT = { pt: 'Português', mat: 'Matemática', info: 'Informática', ce: 'Específicas', outra: 'Outras' };

export async function viewProvas(view, setTitle, params) {
  const task = params.get('task');
  setTitle('Provas reais comentadas', task ? '#/hoje' : '#/praticar');
  const idx = await provasIndex();
  const m = await manifest();
  const outros = (m.provasOficiais || []).filter(p => !idx.some(i => i.slug === p.slug));
  mount(view,
    h('p', { class: 'muted small' }, 'Melhor treino para as férias: abra o PDF oficial (de preferência no computador ou impresso), marque suas respostas aqui com o cronômetro e veja a resolução comentada de cada questão. Cada prova tem 3 horas.'),
    idx.length ? h('div', { class: 'card tight list' }, idx.map(p => { const s = (S.provas || {})[p.slug]; return h('a', { class: 'item', href: `#/prova/${p.slug}` + (task ? `?task=${encodeURIComponent(task)}` : '') },
      h('div', { class: 'grow' }, h('div', { style: { fontWeight: 600 } }, p.titulo), h('div', { class: 'small muted' }, `${p.n} questões comentadas`)),
      s && s.done ? h('span', { class: 'pill ok' }, `${s.ok}/${s.n}`) : s && s.start ? h('span', { class: 'pill warn' }, 'em andamento') : null, h('span', { class: 'go' }, '›')); }))
      : h('div', { class: 'card' }, 'As resoluções comentadas ainda estão sendo preparadas.'),
    outros.length ? h('details', { class: 'card' }, h('summary', null, 'Outras provas oficiais (sem comentários)'), h('div', { class: 'list' }, outros.map(p => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { style: { fontWeight: 600 } }, p.titulo), h('div', { class: 'small' }, h('a', { href: p.prova, target: '_blank', rel: 'noopener' }, 'Prova'), p.gabarito ? [' · ', h('a', { href: p.gabarito, target: '_blank', rel: 'noopener' }, 'Gabarito')] : null)))))) : null);
}

export async function viewProva(view, slug, setTitle, params) {
  const task = params.get('task');
  const p = await prova(slug);
  setTitle(p.titulo, '#/provas');
  document.body.classList.add('focus');
  const s = st(slug);
  const letters = p.questoes.some(q => q.gabarito === 'E') ? ['A', 'B', 'C', 'D', 'E'] : ['A', 'B', 'C', 'D'];
  const links = h('div', { class: 'btnrow', style: { marginTop: 0 } }, h('a', { class: 'btn primary', href: p.prova, target: '_blank', rel: 'noopener' }, 'Abrir prova (PDF)'), p.gabarito ? h('a', { class: 'btn', href: p.gabarito, target: '_blank', rel: 'noopener' }, 'Gabarito oficial') : null);

  if (params.get('ver')) {
    // consulta: resoluções sem fazer a prova (não grava nota)
    const alvo = Number(params.get('q')) || 0;
    mount(view, h('p', { class: 'muted small' }, 'Modo consulta: gabarito oficial e resolução de cada questão, sem registrar nota. Para treinar de verdade, faça a prova com o cronômetro.'), links,
      h('a', { class: 'btn block mt mb', href: '#/prova/' + slug }, 'Fazer esta prova com cronômetro'),
      p.questoes.map(q => h('details', { class: 'card', open: q.n === alvo, id: 'q' + q.n }, h('summary', null, h('span', { class: 'pill' }, `Q${q.n}`), ' ', h('span', { class: 'small' }, q.anulada ? 'anulada' : `gabarito: ${q.gabarito}`), q.divergente ? h('span', { class: 'pill warn', style: { marginLeft: '6px' } }, 'gabarito discutível') : null),
        h('div', { class: 'mt' }, passoAPasso(q.resolucao)), q.dica ? h('div', { class: 'callout small', html: '<b>Leve desta questão:</b> ' + q.dica }) : null)));
    if (alvo) setTimeout(() => { const el = document.getElementById('q' + alvo); el && el.scrollIntoView({ block: 'start' }); }, 50);
    return;
  }
  if (!s.done) {
    if (!s.start) {
      return mount(view, h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Antes de começar'), h('div', { class: 'content' }, h('ul', null,
        h('li', null, 'Abra o PDF da prova em outra tela (ou imprima). Aqui fica só a folha de respostas.'),
        h('li', null, '3 horas, papel e caneta, sem calculadora. Comece pelas Específicas.'),
        h('li', null, 'Ao corrigir, o app usa o gabarito oficial e mostra a resolução comentada de cada questão.'))), links,
        h('button', { class: 'btn primary block mt', onclick: () => { s.start = Date.now(); save(); viewProva(view, slug, setTitle, params); } }, 'Iniciar cronômetro'),
        h('a', { class: 'btn ghost block mt', href: `#/prova/${slug}?ver=1` }, 'Só consultar as resoluções')));
    }
    const clock = h('span', { class: 'pill warn' });
    const tick = () => { if (!clock.isConnected) return clearInterval(iv); const sec = Math.floor((Date.now() - s.start) / 1000); const left = 10800 - sec; clock.textContent = left > 0 ? `${Math.floor(left / 3600)}h${String(Math.floor(left % 3600 / 60)).padStart(2, '0')} restantes` : `tempo esgotado (+${Math.floor(-left / 60)} min)`; };
    const iv = setInterval(tick, 10000);
    const count = h('span', { class: 'small muted' });
    const upd = () => { count.textContent = `${Object.keys(s.ans).length}/${p.questoes.length} marcadas`; };
    const rows = p.questoes.map(q => { const row = h('div', { class: 'sheet-row' }, h('span', { class: 'sheet-n' }, q.n), letters.map(L => h('button', { class: 'sheet-b' + (s.ans[q.n] === L ? ' on' : ''), onclick: e => { if (s.ans[q.n] === L) delete s.ans[q.n]; else s.ans[q.n] = L; save(); row.querySelectorAll('.sheet-b').forEach(b => b.classList.toggle('on', b.textContent === s.ans[q.n])); upd(); } }, L))); return row; });
    mount(view, links, h('div', { class: 'row mt mb' }, clock, h('span', { class: 'right' }, count)), h('div', { class: 'card tight' }, rows),
      h('div', { class: 'sticky-actions' }, h('button', { class: 'btn primary block', onclick: () => {
        const blank = p.questoes.length - Object.keys(s.ans).length;
        if (!window.confirm(blank ? `Faltam ${blank} em branco. Corrigir mesmo assim?` : 'Corrigir a prova agora?')) return;
        s.done = true; s.end = Date.now(); s.date = today();
        s.n = p.questoes.length; s.ok = p.questoes.filter(q => q.anulada || s.ans[q.n] === q.gabarito).length; save();
        if (task) completeTask(task);
        viewProva(view, slug, setTitle, params); window.scrollTo(0, 0);
      } }, 'Corrigir prova')));
    setTimeout(tick, 0); upd();
    return;
  }

  // corrigida
  const per = {};
  for (const q of p.questoes) { const k = q.materia; per[k] = per[k] || { n: 0, ok: 0 }; per[k].n++; if (q.anulada || s.ans[q.n] === q.gabarito) per[k].ok++; }
  let onlyWrong = true;
  const list = h('div');
  const draw = () => mount(list, p.questoes.filter(q => !onlyWrong || !(q.anulada || s.ans[q.n] === q.gabarito)).map(q => {
    const ok = q.anulada || s.ans[q.n] === q.gabarito;
    return h('details', { class: 'card' }, h('summary', null, h('span', { class: 'pill ' + (ok ? 'ok' : 'bad') }, `Q${q.n}`), ' ', h('span', { class: 'small' }, q.anulada ? 'anulada' : `sua: ${s.ans[q.n] || '–'} · gabarito: ${q.gabarito}`), q.divergente ? h('span', { class: 'pill warn', style: { marginLeft: '6px' } }, 'gabarito discutível') : null),
      h('div', { class: 'mt' }, passoAPasso(q.resolucao)), q.dica ? h('div', { class: 'callout small', html: '<b>Leve desta questão:</b> ' + q.dica }) : null,
      !ok && q.topico && !/99$/.test(q.topico) ? h('a', { class: 'btn sm mt', href: '#/t/' + q.topico }, 'Revisar o tópico') : null);
  }));
  const toggle = h('div', { class: 'chips mb' });
  const drawT = () => mount(toggle, [[true, 'Só as que errei'], [false, 'Todas']].map(([k, lb]) => h('button', { class: 'chip' + (onlyWrong === k ? ' on' : ''), onclick: () => { onlyWrong = k; drawT(); draw(); } }, lb)));
  mount(view,
    h('div', { class: 'card center' }, h('div', { class: 'stat' }, `${s.ok}/${s.n}`), h('div', { class: 'muted' }, `${pct(s.ok, s.n)}% · nota VUNESP ${(s.ok * 100 / s.n).toFixed(1)}`), h('div', { class: 'small muted' }, `${fmtDate(s.date)} · ${Math.round((s.end - s.start) / 60000)} min`)),
    h('div', { class: 'card' }, Object.entries(per).map(([k, v]) => h('div', { class: 'row', style: { margin: '6px 0' } }, h('span', { class: 'dot ' + k }), h('span', { class: 'grow' }, MAT[k] || k), h('b', null, `${v.ok}/${v.n}`)))),
    links, h('h2', null, 'Resoluções comentadas'), toggle, list,
    h('button', { class: 'btn ghost block mt', onclick: () => { if (window.confirm('Apagar suas respostas desta prova para refazer?')) { delete S.provas[slug]; save(); viewProva(view, slug, setTitle, params); } } }, 'Refazer esta prova'));
  drawT(); draw();
}
