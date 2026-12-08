// Uso: node tools/blind-treino.mjs <id>             gera work/blind-treino/<id>.json a partir do rascunho work/treino/<id>.json
//      node tools/blind-treino.mjs --compare <id>   compara work/verif-treino/<id>.json com o rascunho
//      node tools/blind-treino.mjs --merge <id>     valida o rascunho e publica em data/treino/<id>.json
// Arquivo cego: guiadas com o enunciado da questão e, em cada passo, só a pergunta e as opções (embaralhadas);
// afirmações de certo/errado sem o gabarito.
// Formato de work/verif-treino/<id>.json:
//   { "guiadas": [{ "id": "m05-g1", "passos": [ 2, 120, 0 ], "problema": "" }],     (índice da opção no arquivo cego, ou número; null = não dá para responder)
//     "vf": [{ "id": "m05-v1", "certo": true, "confianca": "alta|media|baixa", "problema": "" }] }
import { existsSync } from 'node:fs';
import { P, readJ, writeJ, topicFile, perm, strip } from './lib.mjs';
import { validateTreinoObj } from './validate-treino.mjs';

const mode = ['--compare', '--merge'].includes(process.argv[2]) ? process.argv[2] : null;
const id = process.argv[mode ? 3 : 2];
if (!id) { console.error('uso: node tools/blind-treino.mjs [--compare|--merge] <id>'); process.exit(2); }
const df = P('work', 'treino', id + '.json');
if (!existsSync(df)) { console.error('falta ' + df); process.exit(2); }
const d = readJ(df), t = readJ(topicFile(id));
const qById = Object.fromEntries(t.questoes.map(q => [q.id, q]));
const pm = (g, k, n) => perm(n, `${g.id}|${k}|blind`);

if (mode === '--merge') {
  const { errs, warns, stats } = validateTreinoObj(id, d, t);
  console.log(`${id}: ${errs.length ? 'ERRO' : 'OK'} (${stats.r} roteiros, ${stats.g} guiadas, ${stats.v} certo/errado)`);
  errs.forEach(m => console.log('  ERRO  ' + m)); warns.forEach(m => console.log('  aviso ' + m));
  if (errs.length) process.exit(1);
  writeJ(P('data', 'treino', id + '.json'), d); console.log('  gravado em data/treino/' + id + '.json');
} else if (!mode) {
  writeJ(P('work', 'blind-treino', id + '.json'), {
    id, titulo: t.titulo,
    instrucao: 'Guiadas: leia o enunciado e responda cada passo NA ORDEM (os passos constroem a resolução). Passo "escolha": índice da opção certa (0 = primeira). Passo "numero": o número, com ponto decimal. Certo/errado: julgue cada afirmação.',
    guiadas: (d.guiadas || []).map(g => { const q = qById[g.q] || {}; return { id: g.id, enunciado: q.enunciado, alternativas: q.alternativas, passos: (g.passos || []).map((p, k) => p.tipo === 'escolha' ? { tipo: 'escolha', pergunta: p.pergunta, opcoes: pm(g, k, p.opcoes.length).map(i => p.opcoes[i]) } : { tipo: 'numero', pergunta: p.pergunta, unidade: p.unidade || '' }) }; }),
    vf: (d.vf || []).map(v => ({ id: v.id, afirmacao: v.afirmacao })),
  });
  console.log(`work/blind-treino/${id}.json: ${(d.guiadas || []).length} guiadas, ${(d.vf || []).length} certo/errado`);
} else {
  const vf = P('work', 'verif-treino', id + '.json');
  if (!existsSync(vf)) { console.error('falta ' + vf); process.exit(2); }
  const v = readJ(vf), vg = Object.fromEntries((v.guiadas || []).map(x => [x.id, x])), vv = Object.fromEntries((v.vf || []).map(x => [x.id, x]));
  const diff = []; let okG = 0, okV = 0;
  for (const g of d.guiadas || []) {
    const r = vg[g.id];
    if (!r) { diff.push({ id: g.id, tipo: 'sem-resolucao' }); continue; }
    const bad = [];
    g.passos.forEach((p, k) => {
      const a = (r.passos || [])[k];
      if (p.tipo === 'escolha') { const orig = Number.isInteger(a) && a >= 0 && a < p.opcoes.length ? pm(g, k, p.opcoes.length)[a] : -1; if (orig !== p.correta) bad.push({ passo: k + 1, pergunta: strip(p.pergunta), autor: strip(p.opcoes[p.correta]), verificador: orig < 0 ? '(sem resposta)' : strip(p.opcoes[orig]) }); }
      else if (!(typeof a === 'number' && Math.abs(a - p.valor) <= (p.tol || 0) + Math.abs(p.valor) * 1e-6 + 1e-9)) bad.push({ passo: k + 1, pergunta: strip(p.pergunta), autor: p.valor, verificador: a == null ? '(sem resposta)' : a });
    });
    if (!bad.length && !r.problema) okG++; else diff.push({ id: g.id, q: g.q, tipo: bad.length ? 'GUIADA-DIVERGE' : 'guiada-com-ressalva', passos: bad, problema: r.problema || '' });
  }
  for (const x of d.vf || []) {
    const r = vv[x.id];
    if (!r) { diff.push({ id: x.id, tipo: 'sem-resolucao' }); continue; }
    if (r.certo === x.certo && !r.problema) okV++; else diff.push({ id: x.id, tipo: r.certo === x.certo ? 'vf-com-ressalva' : 'VF-DIVERGE', afirmacao: strip(x.afirmacao), autor: x.certo, verificador: r.certo, confianca: r.confianca || '', problema: r.problema || '' });
  }
  writeJ(P('work', 'diff-treino', id + '.json'), diff);
  console.log(`${id}: guiadas ${okG}/${(d.guiadas || []).length} confirmadas; certo/errado ${okV}/${(d.vf || []).length} confirmadas; ${diff.length} itens em work/diff-treino/${id}.json`);
}
