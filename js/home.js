import { S, save, today, streak, xp, exportData, importData, resetAll } from './store.js';
import { manifest, warmAll } from './data.js';
import { session, dayMode, MODE_LABEL, pace, pickMixed, pickSimulado, pickTreino, estimate, lessonQueue, nextTask, sessionProgress, xpGoal } from './plan.js';
import { runTask, ICON } from './flow.js';
import { startQuiz, activeQuiz, clearQuiz, ERROS } from './quiz.js';
import { h, fmtDate, diffDays, addDays, pct, toast, dstr, mount } from './util.js';

const META = 42; // alvo de acertos em 50 (cadastro reserva: o que vale é a colocação)

export async function viewHoje(view) {
  const m = await manifest();
  const d = today(), mode = dayMode(d), left = diffDays(d, S.settings.examDate);
  const out = [];
  const aq = activeQuiz();
  if (aq && !aq.done) out.push(h('div', { class: 'card hl' }, h('b', null, 'Você parou no meio de: ' + aq.title), h('div', { class: 'btnrow' }, h('a', { class: 'btn primary', href: '#/quiz' }, 'Continuar'), h('button', { class: 'btn', onclick: () => { clearQuiz(); viewHoje(view); } }, 'Descartar'))));

  if (!S.seenIntro) out.push(h('div', { class: 'card hl' },
    h('h2', { style: { marginTop: 0 } }, 'Como funciona'),
    h('div', { class: 'content small' }, h('ul', null,
      h('li', null, h('b', null, 'Um botão só: '), 'toque em Continuar e o app escolhe o próximo passo.'),
      h('li', null, h('b', null, 'No ônibus: '), 'aulas em trechos curtos com letra grande e figuras, um toque por vez. Sem texto longo.'),
      h('li', null, h('b', null, 'Nas férias: '), 'contas no papel, interpretação de texto e provas reais com cronômetro.'),
      h('li', null, h('b', null, 'Instale: '), 'Compartilhar → Adicionar à Tela de Início. Funciona sem internet.'))),
    h('button', { class: 'btn primary block mt', onclick: () => { S.seenIntro = true; save(); viewHoje(view); } }, 'Entendi')));

  if (!S.settings.vacStart && left > 3) {
    const inp = h('input', { type: 'date', min: d, max: addDays(S.settings.examDate, -1) });
    out.push(h('div', { class: 'card' }, h('b', null, 'Quando começam seus 15 dias de férias?'), h('p', { class: 'small muted' }, 'Contas longas, interpretação de texto e simulados ficam para as férias. Informe a data para o plano se ajustar.'),
      h('div', { class: 'row mt' }, inp, h('button', { class: 'btn primary', onclick: () => { if (!inp.value) return; S.settings.vacStart = inp.value; delete S.sessions[d]; save(); viewHoje(view); } }, 'Salvar'))));
  }

  if (mode === 'prova') {
    out.push(h('div', { class: 'card hl' }, h('h2', { style: { marginTop: 0 } }, 'É hoje. Você treinou para isso.'), h('div', { class: 'content' }, h('ul', null,
      h('li', null, 'Leve documento original com foto, caneta azul ou preta de corpo transparente e o comprovante.'),
      h('li', null, 'Chegue com 1 hora de antecedência; confira o local no edital de convocação da VUNESP.'),
      h('li', null, '3 h para 50 questões = 3,6 min por questão. Comece pelas Específicas (primeiro critério de desempate).'),
      h('li', null, 'Travou? Marque, siga e volte no fim. Não deixe nenhuma em branco: não há desconto por erro.')))));
  } else if (mode === 'pos') {
    out.push(h('div', { class: 'card' }, h('p', null, 'Prova realizada. O treino continua disponível em Praticar.')));
  } else {
    const s = await session(d);
    const p = await pace();
    const nx = nextTask(d), pr = sessionProgress(d), x = xp(d), goal = xpGoal(d);
    // herói: um único próximo passo
    out.push(h('div', { class: 'card hero' },
      h('div', { class: 'row' }, h('span', { class: 'pill ' + (mode === 'ferias' ? 'warn' : '') }, MODE_LABEL[mode] + (s.vac ? ` · dia ${s.vac}/${S.settings.vacDays}` : '')), h('span', { class: 'pill right' }, `🔥 ${streak()} dias`)),
      nx ? [h('div', { class: 'tag mt' }, `Próximo passo · ${nx.bloco} · ≈ ${nx.t.min} min`), h('div', { class: 'hero-t' }, `${ICON[nx.t.tipo] || ''} ${nx.t.titulo}`), nx.t.sub ? h('div', { class: 'muted small' }, nx.t.sub) : null,
        h('button', { class: 'btn primary block big-btn mt', onclick: () => runTask(nx.t, nx.ref) }, pr.done ? '▶ Continuar' : '▶ Começar')]
        : [h('div', { class: 'hero-t mt' }, '✓ Plano do dia concluído'), h('div', { class: 'btnrow' },
          h('button', { class: 'btn', onclick: async () => { const q = await lessonQueue(); if (q[0]) location.hash = `#/l/${q[0].topic}/${q[0].lesson}`; else toast('Todas as aulas já foram feitas.'); } }, '+1 aula'),
          h('button', { class: 'btn', onclick: async () => startQuiz({ title: 'Treino extra', ids: await pickMixed(8, mode === 'ferias' ? 'todas' : 'onibus'), back: '#/hoje' }) }, '+8 questões'))],
      h('div', { class: 'row mt small muted' }, h('span', null, `Meta do dia: ${Math.min(x, goal)}/${goal} XP`), h('span', { class: 'right' }, `${pr.done}/${pr.total} passos`)),
      h('div', { class: 'bar', style: { marginTop: '4px' } }, h('i', { style: { width: Math.min(100, pct(x, goal)) + '%' } }))));

    const est = await estimate();
    const day = S.days[d] || { q: 0, ok: 0 };
    out.push(h('div', { class: 'grid3' },
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Faltam'), h('div', { class: 'stat' }, left, h('span', { class: 'small muted' }, ' dias'))),
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Hoje'), h('div', { class: 'stat' }, day.q, h('span', { class: 'small muted' }, day.q ? ` · ${pct(day.ok, day.q)}%` : ' q.'))),
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Nota prevista'), h('div', { class: 'stat' }, est.answered >= 20 ? Math.round(est.total) : '–', h('span', { class: 'small muted' }, '/50')))));

    out.push(h('details', { class: 'card' }, h('summary', null, `Plano de hoje · ${fmtDate(d)}`),
      p.remaining ? h('p', { class: 'small muted mt' }, `${p.remaining} aulas restantes até a prova` + (p.remaining > p.cap ? ' (mais do que cabe: o fim da trilha fica nos resumos).' : '.')) : null,
      s.blocks.map(b => [h('div', { class: 'sec-h' }, b.titulo, h('span', { class: 'small muted right' }, b.sub || '')),
        b.tarefas.map(t => { const ref = `${d}|${t.id}`; return h('div', { class: 'task' + (t.done ? ' done' : ''), role: 'button', tabindex: 0, onclick: () => runTask(t, ref) },
          h('span', { class: 'ck' }, t.done ? '✓' : ''), h('div', { class: 'grow' }, h('div', { class: 'tt' }, `${ICON[t.tipo] || ''} ${t.titulo}`), h('div', { class: 'ts' }, (t.sub ? t.sub + ' · ' : '') + `≈ ${t.min} min`)),
          t.materia ? h('span', { class: 'dot ' + t.materia }) : null, h('span', { class: 'go' }, '›')); })])));
  }
  if (!m.topics.some(t => t.ready)) out.push(h('div', { class: 'card' }, 'Conteúdo ainda não publicado.'));
  mount(view, ...out);
}

/* ---------- Praticar ---------- */
export async function viewPraticar(view) {
  const m = await manifest();
  const sel = { mats: new Set(Object.keys(m.materias)), calc: 'onibus', n: 10, studied: true };
  const chips = (items, isOn, toggle) => { const box = h('div', { class: 'chips' }); const draw = () => mount(box, ...items.map(([k, lb]) => h('button', { class: 'chip' + (isOn(k) ? ' on' : ''), onclick: () => { toggle(k); draw(); } }, lb))); draw(); return box; };
  mount(view, 
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Monte um treino'),
      h('label', { class: 'f-row' }, 'Matérias'), chips(Object.entries(m.materias).map(([k, v]) => [k, v.curto]), k => sel.mats.has(k), k => { sel.mats.has(k) ? sel.mats.delete(k) : sel.mats.add(k); }),
      h('label', { class: 'f-row' }, 'Onde você está'), chips([['onibus', 'No ônibus (curtas)'], ['mental', 'De cabeça'], ['todas', 'Com papel']], k => sel.calc === k, k => { sel.calc = k; }),
      h('label', { class: 'f-row' }, 'Quantidade'), chips([[10, '10'], [20, '20'], [30, '30']], k => sel.n === k, k => { sel.n = k; }),
      h('label', { class: 'f-row' }, 'Tópicos'), chips([[true, 'Só os que já estudei'], [false, 'Todos']], k => sel.studied === k, k => { sel.studied = k; }),
      h('button', { class: 'btn primary block mt', onclick: async () => { if (!sel.mats.size) return toast('Escolha ao menos uma matéria.'); startQuiz({ title: 'Treino livre', ids: await pickMixed(sel.n, sel.calc, [...sel.mats], sel.studied), back: '#/praticar' }); } }, 'Começar')),
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Treino rápido'),
      h('p', { class: 'muted small' }, 'Sem calculadora na prova: 5 minutos de conta de cabeça por dia fazem diferença.'),
      h('a', { class: 'btn primary block', href: '#/mental' }, '🧮 Cálculo mental'),
      h('a', { class: 'btn block mt', href: '#/vf/mix?n=15' }, '⚡ Certo ou errado (tópicos estudados)'),
      h('button', { class: 'btn block mt', onclick: async () => { const id = await pickTreino('g'); if (id) location.hash = `#/g/${id}?n=3`; else toast('Sem passo a passo disponível ainda.'); } }, '🧭 Passo a passo guiado')),
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Simulado no formato da prova'),
      h('p', { class: 'muted' }, '50 questões inéditas, 3 horas, sem correção até o fim: 25 Específicas, 10 Português, 10 Matemática, 5 Informática.'),
      h('a', { class: 'btn block mt', href: '#/simulado' }, 'Abrir simulado')),
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Provas reais comentadas'),
      h('p', { class: 'muted' }, 'Provas da VUNESP para Engenheiro Civil (2021–2026) com folha de respostas, correção pelo gabarito oficial e resolução de cada questão.'),
      h('a', { class: 'btn block mt', href: '#/provas' }, 'Abrir provas reais')));
}

export async function viewSimulado(view, setTitle, params) {
  const task = params.get('task');
  setTitle('Simulado', task ? '#/hoje' : '#/praticar');
  mount(view,
    h('div', { class: 'card hl' }, h('h2', { style: { marginTop: 0 } }, 'Recomendado: prova real comentada'), h('p', { class: 'muted' }, 'Uma prova de verdade da VUNESP mede melhor o seu nível do que um simulado. Faça uma por vez, com 3 horas.'), h('a', { class: 'btn primary block mt', href: '#/provas' + (task ? `?task=${encodeURIComponent(task)}` : '') }, 'Escolher uma prova real')), 
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Regras do treino'), h('div', { class: 'content' }, h('ul', null,
      h('li', null, 'Reserve 3 horas sem interrupção, com papel e caneta, sem calculadora.'),
      h('li', null, 'Ordem sugerida: Específicas → Matemática → Português → Informática.'),
      h('li', null, 'Não há correção durante a prova. No fim você vê a nota no critério da VUNESP e todos os erros comentados.'),
      h('li', null, 'Se o app fechar, o simulado continua de onde parou.'))),
      h('button', { class: 'btn primary block mt', onclick: async () => { const ids = await pickSimulado(); startQuiz({ title: 'Simulado', ids, exam: true, task, back: task ? '#/hoje' : '#/praticar' }); } }, 'Começar agora')),
    S.sims.length ? h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Histórico'), S.sims.slice().reverse().map(s => h('div', { class: 'row', style: { margin: '6px 0' } }, h('span', { class: 'grow' }, fmtDate(s.date)), h('span', { class: 'muted small' }, `${Math.floor(s.sec / 60)} min`), h('b', null, `${s.ok}/${s.n}`)))) : null);
}

/* ---------- Progresso ---------- */
export async function viewProgresso(view) {
  const m = await manifest();
  const est = await estimate();
  const left = diffDays(today(), S.settings.examDate);
  const rows = m.topics.filter(t => t.ready).map(t => {
    let n = 0, ok = 0; for (const [id, o] of Object.entries(S.q)) if (id.startsWith(t.id + '-')) { n += o.n; ok += o.ok; }
    const acc = n ? ok / n : null;
    return { t, n, acc, pri: (t.peso || .5) * (1 - (acc == null ? 0.2 : acc)) * (n ? 1 : 0.6) };
  });
  const weak = rows.filter(r => r.n >= 4).sort((a, b) => b.pri - a.pri).slice(0, 8);
  const errCount = {}; for (const e of Object.values(S.err || {})) errCount[e.t] = (errCount[e.t] || 0) + 1;
  const errRows = ERROS.map(([k, lb]) => [k, lb, errCount[k] || 0]).filter(r => r[2]).sort((a, b) => b[2] - a[2]), errTot = errRows.reduce((a, r) => a + r[2], 0);
  const CONSELHO = { leitura: 'Maior causa: leitura. Sublinhe o que a questão PEDE antes de fazer conta e confira no fim se respondeu isso.', montagem: 'Maior causa: montagem. Use os roteiros de resolução e o passo a passo guiado do tópico antes das questões.', conta: 'Maior causa: conta. Faça o sprint de cálculo mental todo dia e escreva cada passo no papel, sem pular.', unidade: 'Maior causa: unidade. Escreva a unidade ao lado de cada número e converta tudo antes de calcular.', conteudo: 'Maior causa: regra que faltou. Releia o resumo e faça o certo/errado do tópico antes de voltar às questões.', pressa: 'Maior causa: pressa. Na prova são 3,6 min por questão: releia a pergunta antes de marcar.' };
  const days = Array.from({ length: 14 }, (_, i) => addDays(today(), i - 13)).map(d => (S.days[d] || {}).q || 0), mx = Math.max(10, ...days);
  mount(view, 
    h('div', { class: 'card' },
      h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'tag' }, 'Nota prevista hoje'), h('div', { class: 'stat' }, est.answered >= 20 ? est.total.toFixed(1) : '–', h('span', { class: 'small muted' }, ' / 50'))), h('div', { style: { textAlign: 'right' } }, h('div', { class: 'tag' }, 'Alvo'), h('div', { class: 'stat' }, META))),
      h('div', { class: 'bar mt' }, h('i', { style: { width: (est.answered >= 20 ? pct(est.total, 50) : 0) + '%' } })),
      h('p', { class: 'small muted mt' }, est.answered >= 20 ? `Cadastro reserva: passar da nota mínima (25) não basta, o que conta é ficar entre os primeiros. Faltam ${left} dias.` : 'Responda pelo menos 20 questões para a estimativa aparecer.')),
    h('div', { class: 'card' }, Object.entries(m.materias).map(([k, v]) => { const r = est.res[k]; return h('div', { style: { margin: '10px 0' } },
      h('div', { class: 'row' }, h('span', { class: 'dot ' + k }), h('span', { class: 'grow' }, v.nome), h('b', null, r.acc == null ? '–' : `${Math.round(r.acc * 100)}%`), h('span', { class: 'small muted' }, `${r.n} resp. · ≈${r.exp.toFixed(1)}/${v.nProva}`)),
      h('div', { class: 'bar ' + k, style: { marginTop: '4px' } }, h('i', { style: { width: (r.acc == null ? 0 : Math.round(r.acc * 100)) + '%' } }))); })),
    h('h2', null, 'Onde está o seu próximo ponto'),
    weak.length ? h('div', { class: 'card tight list' }, weak.map(r => h('a', { class: 'item', href: '#/t/' + r.t.id }, h('span', { class: 'dot ' + r.t.materia }), h('div', { class: 'grow' }, r.t.titulo, h('div', { class: 'small muted' }, `~${r.t.peso} questão(ões) na prova · ${r.n} respostas`)), h('span', { class: 'pill ' + (r.acc >= .8 ? 'ok' : r.acc >= .6 ? 'warn' : 'bad') }, Math.round(r.acc * 100) + '%'))))
      : h('p', { class: 'muted' }, 'Aparece aqui depois de algumas questões respondidas por tópico.'),
    errRows.length ? [h('h2', null, 'Por que você erra'), h('div', { class: 'card' }, errRows.map(([k, lb, n]) => h('div', { style: { margin: '8px 0' } }, h('div', { class: 'row' }, h('span', { class: 'grow' }, lb), h('b', null, n)), h('div', { class: 'bar', style: { marginTop: '4px' } }, h('i', { style: { width: pct(n, errTot) + '%' } })))),
      h('p', { class: 'small muted mt' }, CONSELHO[errRows[0][0]]))] : null,
    h('h2', null, 'Questões por dia (14 dias)'),
    h('div', { class: 'card' }, h('div', { class: 'heat' }, days.map(q => h('i', { class: q ? '' : 'z', style: { height: Math.max(3, Math.round(100 * q / mx)) + '%' }, title: q })))),
    h('a', { class: 'btn block mt', href: '#/ajustes' }, 'Ajustes, férias e backup'));
}

/* ---------- Ajustes ---------- */
export async function viewAjustes(view, setTitle) {
  setTitle('Ajustes', '#/progresso');
  const s = S.settings, d = today();
  const redo = () => { delete S.sessions[d]; save(); };
  const vac = h('input', { type: 'date', value: s.vacStart || '', onchange: e => { s.vacStart = e.target.value || null; redo(); toast('Férias atualizadas. Plano recalculado.'); } });
  const vdays = h('input', { type: 'number', min: 1, max: 40, value: s.vacDays, onchange: e => { s.vacDays = Math.max(1, Number(e.target.value) || 15); redo(); } });
  const wd = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  const bus = h('div', { class: 'chips' });
  const drawBus = () => mount(bus, ...wd.map((l, i) => h('button', { class: 'chip' + (s.busDays.includes(i) ? ' on' : ''), onclick: () => { s.busDays = s.busDays.includes(i) ? s.busDays.filter(x => x !== i) : [...s.busDays, i]; redo(); drawBus(); } }, l)));
  drawBus();
  const off = h('span', { class: 'small muted' }, '');
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async e => { const f = e.target.files[0]; if (!f) return; try { importData(await f.text()); toast('Progresso restaurado.'); location.hash = '#/hoje'; } catch (err) { toast('Não consegui ler esse arquivo.'); } } });
  mount(view,
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Plano'),
      h('label', { class: 'f-row' }, 'Início das férias'), vac,
      h('label', { class: 'f-row' }, 'Dias de férias'), vdays,
      h('label', { class: 'f-row' }, 'Dias em que pega o ônibus'), bus,
      h('label', { class: 'f-row' }, 'Flashcards novos por dia'), h('input', { type: 'number', min: 5, max: 80, value: s.newCards, onchange: e => { s.newCards = Math.max(5, Number(e.target.value) || 20); save(); } })),
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Aparência'),
      h('div', { class: 'chips' }, [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, lb]) => h('button', { class: 'chip' + (s.theme === k ? ' on' : ''), onclick: () => { s.theme = k; save(); applyTheme(); viewAjustes(view, setTitle); } }, lb)))),
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Uso sem internet'),
      h('p', { class: 'small muted' }, 'Baixa todas as lições e questões para o aparelho. Faça uma vez no Wi-Fi.'),
      h('button', { class: 'btn block mt', onclick: async e => { e.target.disabled = true; const n = await warmAll((a, b) => { off.textContent = `${a}/${b} tópicos`; }); off.textContent = `${n} tópicos prontos para uso offline.`; e.target.disabled = false; } }, 'Baixar tudo agora'), off),
    h('div', { class: 'card' }, h('h2', { style: { marginTop: 0 } }, 'Backup do progresso'),
      h('p', { class: 'small muted' }, 'O progresso fica só neste aparelho. Exporte de vez em quando, e sempre antes de trocar de celular ou limpar o navegador.'),
      h('div', { class: 'btnrow' },
        h('button', { class: 'btn', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([exportData()], { type: 'application/json' })), download: `progresso-${dstr()}.json` }); document.body.append(a); a.click(); a.remove(); } }, 'Exportar'),
        h('button', { class: 'btn', onclick: () => file.click() }, 'Importar')), file,
      h('button', { class: 'btn ghost block mt', onclick: () => { if (window.confirm('Apagar todo o progresso deste aparelho? Não dá para desfazer.')) { resetAll(); clearQuiz(); location.hash = '#/hoje'; } } }, 'Apagar tudo e recomeçar')));
}

export function applyTheme() {
  const t = S.settings.theme;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
}
