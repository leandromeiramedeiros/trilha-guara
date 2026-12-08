/* Geradores de contas para o treino de cálculo mental (prova sem calculadora). Sem DOM: dá para testar no node.
   gerar(tipo, nivel, rnd) -> { tipo, nivel, pergunta, valor, tol, unidade, dica, conta }
   nivel 1 = números redondos · 2 = números do dia a dia da prova · 3 = dois passos ou números quebrados. */

export const TIPOS = [
  { k: 'pct', nome: 'Porcentagem de um valor', nivelMax: 3 },
  { k: 'fator', nome: 'Aumento e desconto', nivelMax: 3 },
  { k: 'fracao', nome: 'Fração, decimal e %', nivelMax: 3 },
  { k: 'fracq', nome: 'Fração de quantidade', nivelMax: 3 },
  { k: 'pot10', nome: '×10, ÷100, ×0,1…', nivelMax: 3 },
  { k: 'tabuada', nome: 'Tabuada e produtos úteis', nivelMax: 3 },
  { k: 'divisao', nome: 'Divisão exata', nivelMax: 3 },
  { k: 'unidades', nome: 'Conversão de unidades', nivelMax: 3 },
  { k: 'regra3', nome: 'Regra de três', nivelMax: 3 },
  { k: 'eq1', nome: 'Equação do 1º grau', nivelMax: 3 },
  { k: 'mmcmdc', nome: 'MMC e MDC', nivelMax: 3 },
  { k: 'media', nome: 'Média', nivelMax: 3 },
  { k: 'area', nome: 'Área e perímetro', nivelMax: 3 },
  { k: 'pitagoras', nome: 'Pitágoras (ternos)', nivelMax: 3 },
  { k: 'potraiz', nome: 'Potências e raízes', nivelMax: 3 },
];
export const TIPO = Object.fromEntries(TIPOS.map(t => [t.k, t]));

/* ---------- auxiliares ---------- */
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const fix = x => Number(Number(x).toPrecision(12));
export const r2 = x => Math.round(fix(x) * 100) / 100;
/* número "limpo": finito e com no máximo 2 casas */
export const limpo = x => Number.isFinite(x) && Math.abs(fix(x) * 100 - Math.round(fix(x) * 100)) < 1e-7;
export const casas = x => { const s = String(fix(x)); const i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; };
/* 1234.5 -> "1.234,5" (até 4 casas, sem zeros sobrando) */
export function fmt(x) {
  x = fix(x);
  const neg = x < 0, [ip, dp] = Math.abs(x).toFixed(4).split('.');
  const d = dp.replace(/0+$/, '');
  return (neg ? '-' : '') + ip.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d ? ',' + d : '');
}
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const lcm = (a, b) => a / gcd(a, b) * b;
const sup = n => n > 1 ? `<sup>${n}</sup>` : '';
function fatora(n) { const f = []; for (let p = 2; n > 1; p++) { let e = 0; while (n % p === 0) { n /= p; e++; } if (e) f.push([p, e]); } return f; }
const fatStr = f => f.map(([p, e]) => p + sup(e)).join('·') || '1';

/* ---------- geradores ---------- */
const G = {};

G.pct = (r, nv) => {
  const p = nv === 1 ? pick(r, [10, 50, 25]) : pick(r, [10, 5, 1, 25, 20, 50, 12.5, 15, 30]);
  let N;
  if (nv === 1) N = p === 10 ? ri(r, 2, 90) * 10 : p === 50 ? ri(r, 2, 99) * 2 : ri(r, 1, 40) * 4;
  else if (nv === 2) N = p === 12.5 ? ri(r, 2, 30) * 8 : p === 1 ? ri(r, 2, 99) * 100 : ri(r, 1, 40) * 20;
  else N = p === 12.5 ? ri(r, 3, 60) * 8 : ri(r, 12, 480);
  const v = r2(p * N / 100), d10 = fix(N / 10);
  const C = {
    10: [`N ÷ 10 = ${fmt(v)}`, '10%: divida por 10 (a vírgula anda 1 casa para a esquerda).'],
    50: [`N ÷ 2 = ${fmt(v)}`, '50% é a metade.'],
    25: [`N ÷ 2 = ${fmt(N / 2)}; ÷ 2 de novo = ${fmt(v)}`, '25% é um quarto: metade da metade.'],
    5: [`10% = ${fmt(d10)}; metade = ${fmt(v)}`, '5% é a metade de 10%.'],
    1: [`N ÷ 100 = ${fmt(v)}`, '1%: divida por 100 (a vírgula anda 2 casas).'],
    20: [`10% = ${fmt(d10)}; × 2 = ${fmt(v)}`, '20% é o dobro de 10%.'],
    12.5: [`N ÷ 8 = ${fmt(v)}`, '12,5% é um oitavo: metade de 25%.'],
    15: [`10% = ${fmt(d10)}; 5% = ${fmt(d10 / 2)}; soma = ${fmt(v)}`, '15% = 10% + a metade de 10%.'],
    30: [`10% = ${fmt(d10)}; × 3 = ${fmt(v)}`, '30% é o triplo de 10%.'],
  }[p];
  return { pergunta: `<b>${fmt(p)}%</b> de <b>${fmt(N)}</b>`, valor: v, unidade: '', dica: C[1], conta: C[0].replace('N', fmt(N)) };
};

G.fator = (r, nv) => {
  if (nv === 1) {
    const up = r() < 0.5, p = pick(r, [5, 8, 10, 12, 15, 20, 25, 30, 40, 50]);
    const v = r2(up ? 1 + p / 100 : 1 - p / 100);
    return { pergunta: `${up ? 'Aumento' : 'Desconto'} de <b>${p}%</b>: multiplicar por quanto?`, valor: v, unidade: '',
      dica: 'Aumento: 1 + taxa. Desconto: 1 − taxa (taxa em decimal).', conta: `1 ${up ? '+' : '−'} ${fmt(p / 100)} = ${fmt(v)}` };
  }
  if (nv === 2) {
    const up = r() < 0.5, p = pick(r, [5, 10, 15, 20, 25, 30, 50]), N = ri(r, 2, 40) * 20;
    const f = up ? 1 + p / 100 : 1 - p / 100, v = r2(N * f);
    return { pergunta: `<b>${fmt(N)}</b> com ${up ? 'aumento' : 'desconto'} de <b>${p}%</b>`, valor: v, unidade: '',
      dica: 'Multiplique direto pelo fator (ex.: +25% é × 1,25; −20% é × 0,8).', conta: `${fmt(N)} × ${fmt(f)} = ${fmt(v)}` };
  }
  const N = ri(r, 1, 20) * 100, p1 = pick(r, [10, 20, 25, 50]), p2 = pick(r, [10, 20, 25, 50]);
  const u1 = r() < 0.5, u2 = !u1 || r() < 0.3;
  const f1 = u1 ? 1 + p1 / 100 : 1 - p1 / 100, f2 = u2 ? 1 + p2 / 100 : 1 - p2 / 100, v = r2(N * f1 * f2);
  const txt = (u, p) => (u ? 'sobe ' : 'cai ') + p + '%';
  return { pergunta: `<b>${fmt(N)}</b> ${txt(u1, p1)} e depois ${txt(u2, p2)}. Valor final?`, valor: v, unidade: '',
    dica: 'Aumentos e descontos seguidos se multiplicam. Nunca some as taxas.', conta: `${fmt(N)} × ${fmt(f1)} = ${fmt(N * f1)}; × ${fmt(f2)} = ${fmt(v)}` };
};

const FR1 = [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [1, 10]];
const FR = FR1.concat([[3, 5], [4, 5], [1, 8], [3, 8], [5, 8], [3, 10], [7, 10], [1, 20], [3, 20], [1, 25], [1, 50]]);
G.fracao = (r, nv) => {
  const [a, b] = pick(r, nv === 1 ? FR1 : FR), dec = fix(a / b), pc = fix(a * 100 / b);
  const base = `${a} ÷ ${b} = ${fmt(dec)} = ${fmt(pc)}%`;
  const dica = b === 8 ? '1/8 = 0,125 = 12,5% (metade de 1/4). Multiplique pelo de cima.' : 'Decimal: divida o de cima pelo de baixo. Para virar %, multiplique por 100.';
  const modo = nv === 1 ? pick(r, ['dec', 'pc']) : nv === 2 ? pick(r, ['dec', 'pc', 'dec2pc', 'pc2dec']) : pick(r, ['pc', 'num', 'dec2pc']);
  if (modo === 'dec') return { pergunta: `<b>${a}/${b}</b> em decimal`, valor: dec, unidade: '', dica, conta: base };
  if (modo === 'pc') return { pergunta: `<b>${a}/${b}</b> em porcentagem`, valor: pc, unidade: '%', dica, conta: base };
  if (modo === 'dec2pc') return { pergunta: `<b>${fmt(dec)}</b> é quantos por cento?`, valor: pc, unidade: '%', dica: 'Decimal × 100 = porcentagem (a vírgula anda 2 casas).', conta: `${fmt(dec)} × 100 = ${fmt(pc)}%` };
  if (modo === 'pc2dec') return { pergunta: `<b>${fmt(pc)}%</b> em decimal`, valor: dec, unidade: '', dica: 'Porcentagem ÷ 100 = decimal.', conta: `${fmt(pc)} ÷ 100 = ${fmt(dec)}` };
  return { pergunta: `<b>${fmt(pc)}%</b> = ?/${b}. Qual o número de cima?`, valor: a, unidade: '', dica: `Cada 1/${b} vale ${fmt(100 / b)}%. Quantos cabem em ${fmt(pc)}%?`, conta: `${fmt(pc)} ÷ ${fmt(100 / b)} = ${a} → ${a}/${b}` };
};

G.fracq = (r, nv) => {
  if (nv < 3) {
    const b = nv === 1 ? pick(r, [2, 3, 4, 5, 10]) : pick(r, [3, 4, 5, 6, 7, 8, 9, 12]);
    let a = ri(r, 1, b - 1); while (gcd(a, b) > 1) a--;
    const N = b * (nv === 1 ? ri(r, 2, 12) : ri(r, 3, 25)), u = N / b, v = u * a;
    return { pergunta: `<b>${a}/${b}</b> de <b>${fmt(N)}</b>`, valor: v, unidade: '', dica: 'Divida pelo de baixo e multiplique pelo de cima.', conta: `${fmt(N)} ÷ ${b} = ${fmt(u)}; × ${a} = ${fmt(v)}` };
  }
  const b = pick(r, [3, 4, 5]), d = pick(r, [2, 3, 4]); let a = ri(r, 1, b - 1), c = ri(r, 1, d - 1);
  while (gcd(a, b) > 1) a--; while (gcd(c, d) > 1) c--;
  const N = b * d * ri(r, 2, 8), gasto = N / b * a, resto = N - gasto, g2 = resto / d * c, v = resto - g2;
  return { pergunta: `De <b>${fmt(N)}</b> sacos, usou <b>${a}/${b}</b>. Do resto, usou <b>${c}/${d}</b>. Quantos sobraram?`, valor: v, unidade: 'sacos',
    dica: 'Faça em partes: primeiro o que sobrou depois do 1º uso; a 2ª fração é sobre esse resto.',
    conta: `${a}/${b} de ${fmt(N)} = ${fmt(gasto)}; resto ${fmt(resto)}; ${c}/${d} de ${fmt(resto)} = ${fmt(g2)}; sobra ${fmt(v)}` };
};

const OPS10 = [
  ['×', 10, 'Vezes 10: a vírgula anda 1 casa para a direita.'], ['×', 100, 'Vezes 100: a vírgula anda 2 casas para a direita.'],
  ['×', 1000, 'Vezes 1.000: a vírgula anda 3 casas para a direita.'], ['÷', 10, 'Dividir por 10: a vírgula anda 1 casa para a esquerda.'],
  ['÷', 100, 'Dividir por 100: a vírgula anda 2 casas para a esquerda.'], ['÷', 1000, 'Dividir por 1.000: a vírgula anda 3 casas para a esquerda.'],
  ['×', 0.1, 'Vezes 0,1 é o mesmo que dividir por 10.'], ['×', 0.01, 'Vezes 0,01 é o mesmo que dividir por 100.'],
  ['÷', 0.1, 'Dividir por 0,1 é o mesmo que multiplicar por 10.'], ['÷', 0.01, 'Dividir por 0,01 é o mesmo que multiplicar por 100.']];
G.pot10 = (r, nv) => {
  const ops = nv === 1 ? OPS10.slice(0, 6) : nv === 2 ? OPS10 : OPS10.slice(3);
  const [op, k, dica] = pick(r, ops);
  /* casas que o resultado "perde" para a esquerda: o x é escolhido para a resposta ficar com até 2 casas */
  const lg = Math.round(Math.log10(k)), esq = (op === '÷' && lg > 0) || (op === '×' && lg < 0) ? Math.abs(lg) : 0;
  const dx = Math.max(0, Math.min(nv - 1, 2 - esq));
  let x = fix(ri(r, nv === 1 ? 2 : 11, nv === 3 ? 9999 : 999) / 10 ** dx);
  if (esq === 3) x = ri(r, 2, 999) * 10;
  const v = fix(op === '×' ? x * k : x / k);
  return { pergunta: `<b>${fmt(x)} ${op} ${fmt(k)}</b>`, valor: v, unidade: '', dica, conta: `${fmt(x)} ${op} ${fmt(k)} = ${fmt(v)}` };
};

G.tabuada = (r, nv) => {
  if (nv === 1) {
    const a = ri(r, 6, 12), b = ri(r, 3, 12), v = a * b;
    return { pergunta: `<b>${a} × ${b}</b>`, valor: v, unidade: '', dica: 'Travou? Use a vizinha que você sabe e some/tire uma vez.', conta: `${a} × ${b - 1} = ${a * (b - 1)}; + ${a} = ${v}` };
  }
  const kinds = nv === 2 ? ['x5', 'x25', 'x11', 'x15', 'x12', 'x9', 'quad'] : ['x25', 'x125', 'dd', 'quad', 'x15'];
  const kd = pick(r, kinds);
  if (kd === 'x5') { const a = ri(r, 12, 98), v = a * 5; return { pergunta: `<b>${a} × 5</b>`, valor: v, unidade: '', dica: '× 5 = × 10 e depois metade.', conta: `${a} × 10 = ${a * 10}; ÷ 2 = ${v}` }; }
  if (kd === 'x25') { const a = ri(r, 2, nv === 2 ? 12 : 40) * 4, v = a * 25; return { pergunta: `<b>25 × ${a}</b>`, valor: v, unidade: '', dica: '× 25 = × 100 e depois ÷ 4.', conta: `${a} × 100 = ${fmt(a * 100)}; ÷ 4 = ${fmt(v)}` }; }
  if (kd === 'x125') { const a = ri(r, 2, 12) * 8, v = a * 125; return { pergunta: `<b>125 × ${a}</b>`, valor: v, unidade: '', dica: '× 125 = × 1.000 e depois ÷ 8.', conta: `${a} × 1.000 = ${fmt(a * 1000)}; ÷ 8 = ${fmt(v)}` }; }
  if (kd === 'x11') { const a = ri(r, 12, 81), v = a * 11; return { pergunta: `<b>${a} × 11</b>`, valor: v, unidade: '', dica: '× 11 = × 10 + o próprio número.', conta: `${a} × 10 = ${a * 10}; + ${a} = ${v}` }; }
  if (kd === 'x15') { const a = ri(r, 6, nv === 2 ? 24 : 60) * 2, v = a * 15; return { pergunta: `<b>${a} × 15</b>`, valor: v, unidade: '', dica: '× 15 = × 10 + a metade disso.', conta: `${a} × 10 = ${a * 10}; metade = ${a * 5}; soma = ${fmt(v)}` }; }
  if (kd === 'x12') { const a = ri(r, 11, 40), v = a * 12; return { pergunta: `<b>${a} × 12</b>`, valor: v, unidade: '', dica: '× 12 = × 10 + × 2.', conta: `${a * 10} + ${a * 2} = ${v}` }; }
  if (kd === 'x9') { const a = ri(r, 12, 60), v = a * 9; return { pergunta: `<b>${a} × 9</b>`, valor: v, unidade: '', dica: '× 9 = × 10 − o próprio número.', conta: `${a * 10} − ${a} = ${v}` }; }
  if (kd === 'quad') { const a = ri(r, nv === 2 ? 11 : 13, 25), d = a % 10, t = a - d, v = a * a;
    return { pergunta: `<b>${a}<sup>2</sup></b>`, valor: v, unidade: '', dica: 'Quebre em dezena + unidade: (a + b)² = a² + 2ab + b².', conta: d ? `${t}² + 2·${t}·${d} + ${d}² = ${t * t} + ${2 * t * d} + ${d * d} = ${v}` : `${t} × ${t} = ${v}` }; }
  const a = ri(r, 13, 29), b = ri(r, 12, 19), v = a * b;
  return { pergunta: `<b>${a} × ${b}</b>`, valor: v, unidade: '', dica: 'Quebre o segundo número: × 10 e × o resto, depois some.', conta: `${a} × 10 = ${a * 10}; ${a} × ${b - 10} = ${a * (b - 10)}; soma = ${v}` };
};

G.divisao = (r, nv) => {
  if (nv === 1) { const d = ri(r, 2, 9), q = ri(r, 2, 15), D = d * q; return { pergunta: `<b>${D} ÷ ${d}</b>`, valor: q, unidade: '', dica: 'Pense na tabuada: que número vezes ' + d + ' dá ' + D + '?', conta: `${d} × ${q} = ${D} → ${q}` }; }
  if (nv === 2) {
    if (r() < 0.3) { const D = ri(r, 11, 199) * 5, q = D / 5; return { pergunta: `<b>${D} ÷ 5</b>`, valor: q, unidade: '', dica: '÷ 5 = × 2 e depois ÷ 10.', conta: `${D} × 2 = ${D * 2}; ÷ 10 = ${fmt(q)}` }; }
    const d = ri(r, 6, 19), q = ri(r, 11, 40), D = d * q;
    return { pergunta: `<b>${D} ÷ ${d}</b>`, valor: q, unidade: '', dica: 'Separe o número em partes que dividem fácil (ex.: dezenas redondas).', conta: `${d} × ${q} = ${D} → ${q}` };
  }
  const kd = pick(r, ['25', '05', '025', '125', 'grande']);
  if (kd === '25') { const D = ri(r, 2, 60) * 25, q = D / 25; return { pergunta: `<b>${fmt(D)} ÷ 25</b>`, valor: q, unidade: '', dica: '÷ 25 = × 4 e depois ÷ 100.', conta: `${fmt(D)} × 4 = ${fmt(D * 4)}; ÷ 100 = ${fmt(q)}` }; }
  if (kd === '05') { const D = fix(ri(r, 3, 99) / (r() < .5 ? 1 : 2)), q = D * 2; return { pergunta: `<b>${fmt(D)} ÷ 0,5</b>`, valor: q, unidade: '', dica: 'Dividir por 0,5 é dobrar.', conta: `${fmt(D)} × 2 = ${fmt(q)}` }; }
  if (kd === '025') { const D = ri(r, 3, 60), q = D * 4; return { pergunta: `<b>${D} ÷ 0,25</b>`, valor: q, unidade: '', dica: 'Dividir por 0,25 é multiplicar por 4.', conta: `${D} × 4 = ${q}` }; }
  if (kd === '125') { const D = ri(r, 2, 40) * 125, q = D / 125; return { pergunta: `<b>${fmt(D)} ÷ 125</b>`, valor: q, unidade: '', dica: '÷ 125 = × 8 e depois ÷ 1.000.', conta: `${fmt(D)} × 8 = ${fmt(D * 8)}; ÷ 1.000 = ${fmt(q)}` }; }
  const d = pick(r, [12, 15, 16, 24, 32, 45]), q = ri(r, 21, 99), D = d * q;
  return { pergunta: `<b>${fmt(D)} ÷ ${d}</b>`, valor: q, unidade: '', dica: 'Divida em etapas: ' + (d % 2 ? 'por 3 ou 5 primeiro' : 'metade, metade…') + '.', conta: `${d} × ${q} = ${fmt(D)} → ${q}` };
};

const LEN = 'Comprimento: km → m ×1.000; m → cm ×100; cm → mm ×10. No sentido contrário, divida.';
const AREA = 'Área: o fator vai ao quadrado. 1 m = 100 cm → 1 m² = 10.000 cm².';
const VOL = '1 m³ = 1.000 L; 1 L = 1.000 mL = 1 dm³; 1 cm³ = 1 mL.';
const TEMPO = '1 h = 60 min; 1 min = 60 s; 1 h = 3.600 s.';
const MASSA = '1 t = 1.000 kg; 1 kg = 1.000 g.';
const HA = '1 ha = 10.000 m² (um quadrado de 100 m × 100 m); 1 km² = 100 ha.';
/* [de, para, op, n, nivel, dica] */
const UN = [
  ['km', 'm', '×', 1000, 1, LEN], ['m', 'cm', '×', 100, 1, LEN], ['cm', 'mm', '×', 10, 1, LEN], ['m', 'mm', '×', 1000, 1, LEN],
  ['kg', 'g', '×', 1000, 1, MASSA], ['t', 'kg', '×', 1000, 1, MASSA], ['L', 'mL', '×', 1000, 1, VOL], ['m³', 'L', '×', 1000, 1, VOL],
  ['h', 'min', '×', 60, 1, TEMPO], ['min', 's', '×', 60, 1, TEMPO],
  ['m', 'km', '÷', 1000, 2, LEN], ['cm', 'm', '÷', 100, 2, LEN], ['mm', 'cm', '÷', 10, 2, LEN], ['g', 'kg', '÷', 1000, 2, MASSA],
  ['kg', 't', '÷', 1000, 2, MASSA], ['mL', 'L', '÷', 1000, 2, VOL], ['L', 'm³', '÷', 1000, 2, VOL], ['m²', 'cm²', '×', 10000, 2, AREA],
  ['cm²', 'm²', '÷', 10000, 2, AREA], ['ha', 'm²', '×', 10000, 2, HA], ['min', 'h', '÷', 60, 2, TEMPO], ['s', 'min', '÷', 60, 2, TEMPO],
  ['h', 's', '×', 3600, 2, TEMPO], ['dm³', 'L', '×', 1, 2, VOL], ['cm³', 'mL', '×', 1, 2, VOL],
  ['km', 'cm', '×', 100000, 3, LEN], ['m³', 'mL', '×', 1000000, 3, VOL], ['km²', 'm²', '×', 1000000, 3, AREA], ['m²', 'ha', '÷', 10000, 3, HA],
  ['km²', 'ha', '×', 100, 3, HA], ['mm', 'm', '÷', 1000, 3, LEN], ['s', 'h', '÷', 3600, 3, TEMPO], ['m²', 'mm²', '×', 1000000, 3, AREA]];
G.unidades = (r, nv) => {
  const pool = UN.filter(u => u[4] <= nv && (nv === 1 || u[4] >= nv - 1));
  const [de, para, op, n, , dica] = pick(r, pool);
  let x;
  if (op === '÷') x = n === 60 ? ri(r, 1, 24) * 15 : n === 3600 ? ri(r, 1, 12) * 900 : ri(r, 1, 99) * pick(r, [1, 10, 100, 1000]);
  else x = nv === 1 ? ri(r, 2, 50) : nv === 2 ? fix(ri(r, 2, 99) / pick(r, [1, 10])) : fix(ri(r, 2, 99) / pick(r, [10, 100]));
  const v = fix(op === '×' ? x * n : x / n);
  return { pergunta: `<b>${fmt(x)} ${de}</b> em ${para}`, valor: v, unidade: para, dica, conta: `${fmt(x)} ${op} ${fmt(n)} = ${fmt(v)} ${para}` };
};

G.regra3 = (r, nv) => {
  const inversa = nv === 1 ? false : r() < 0.5;
  if (!inversa) {
    const ctx = pick(r, [
      ['sacos de cimento custam R$', 'Quanto custam', 'sacos', 'R$', [18, 45]],
      ['metros de tubo custam R$', 'Quanto custam', 'metros', 'R$', [3, 15]],
      ['m² de piso levam', 'Quantas horas levam', 'm²', 'h', [1, 3]],
      ['m³ de concreto usam', 'Quantos sacos usam', 'm³', 'sacos', [6, 9]]]);
    const u = ri(r, ctx[4][0], ctx[4][1]) * (nv === 3 && ctx[3] === 'R$' ? 1.5 : 1);
    const a = nv === 1 ? pick(r, [2, 4, 5, 10]) : ri(r, 2, 12), b = nv === 1 ? a * ri(r, 2, 6) : ri(r, 3, 30);
    const pa = fix(a * u), v = fix(b * u), un = ctx[3] === 'R$' ? '' : ctx[3];
    const q = !un ? `Se <b>${a}</b> ${ctx[0]} <b>${fmt(pa)}</b>, quanto custam <b>${b}</b> (em R$)?` : `Se <b>${a}</b> ${ctx[0]} <b>${fmt(pa)}</b> ${un}, ${ctx[1].toLowerCase()} <b>${b}</b> ${ctx[2]}?`;
    return { pergunta: q, valor: v, unidade: un, dica: 'Direta: as duas crescem juntas. Ache o valor de 1 e multiplique.', conta: `1 → ${fmt(pa)} ÷ ${a} = ${fmt(u)}; ${b} × ${fmt(u)} = ${fmt(v)}` };
  }
  const T = pick(r, nv === 2 ? [12, 24, 36, 48, 60] : [72, 90, 120, 144, 180]);
  const divs = []; for (let i = 2; i <= T / 2 && i <= 20; i++) if (T % i === 0) divs.push(i);
  const a = pick(r, divs); let b = pick(r, divs); if (b === a) b = divs[(divs.indexOf(a) + 1) % divs.length];
  const ctx = pick(r, [
    [`<b>${a}</b> pedreiros fazem o serviço em <b>${T / a}</b> dias. Com <b>${b}</b> pedreiros, quantos dias?`, 'dias', 'pedreiros × dias'],
    [`Com vazão de <b>${a}</b> L/min, a caixa enche em <b>${T / a}</b> min. Com <b>${b}</b> L/min, em quantos minutos?`, 'min', 'vazão × tempo'],
    [`A <b>${a * 10}</b> km/h a viagem leva <b>${T / a}</b> h. A <b>${b * 10}</b> km/h, quantas horas?`, 'h', 'velocidade × tempo']]);
  const v = fix(T / b), k = ctx[0].includes('km/h') ? 10 : 1;
  return { pergunta: ctx[0], valor: v, unidade: ctx[1], dica: `Inversa: um sobe, o outro desce. O produto (${ctx[2]}) fica igual.`,
    conta: `${fmt(a * k)} × ${fmt(T / a)} = ${fmt(T * k)}; ${fmt(T * k)} ÷ ${fmt(b * k)} = ${fmt(v)}` };
};

G.eq1 = (r, nv) => {
  const x = ri(r, 1, nv === 3 ? 15 : 12), dica = 'Desfaça na ordem inversa: primeiro tire o que soma ou subtrai, depois divida.';
  const q = s => `<b>${s}</b>. Quanto vale x?`;
  if (nv === 1) {
    if (r() < 0.5) { const b = ri(r, 2, 30), c = x + b; return { pergunta: q(`x + ${b} = ${c}`), valor: x, unidade: '', dica, conta: `x = ${c} − ${b} = ${x}` }; }
    const a = ri(r, 2, 9), c = a * x; return { pergunta: q(`${a}x = ${c}`), valor: x, unidade: '', dica, conta: `x = ${c} ÷ ${a} = ${x}` };
  }
  if (nv === 2) {
    const a = ri(r, 2, 9), b = ri(r, 1, 30), menos = r() < 0.4 && a * x > b, c = menos ? a * x - b : a * x + b;
    return { pergunta: q(`${a}x ${menos ? '−' : '+'} ${b} = ${c}`), valor: x, unidade: '', dica,
      conta: `${a}x = ${c} ${menos ? '+' : '−'} ${b} = ${a * x}; x = ${a * x} ÷ ${a} = ${x}` };
  }
  const kd = pick(r, ['par', 'dois', 'div']);
  if (kd === 'par') { const a = ri(r, 2, 6), b = ri(r, 1, 9), c = a * (x + b); return { pergunta: q(`${a}(x + ${b}) = ${c}`), valor: x, unidade: '', dica, conta: `x + ${b} = ${c} ÷ ${a} = ${x + b}; x = ${x + b} − ${b} = ${x}` }; }
  if (kd === 'dois') {
    const c = ri(r, 1, 5), a = c + ri(r, 1, 5), d = ri(r, 10, 40), b = d - (a - c) * x;
    const lhs = b === 0 ? `${a}x` : `${a}x ${b < 0 ? '−' : '+'} ${Math.abs(b)}`;
    return { pergunta: q(`${lhs} = ${c}x + ${d}`), valor: x, unidade: '', dica: 'Junte os x de um lado e os números do outro (trocou de lado, troca o sinal).',
      conta: `${a}x − ${c}x = ${d} ${b < 0 ? '+' : '−'} ${Math.abs(b)} → ${a - c}x = ${(a - c) * x} → x = ${x}` };
  }
  const a = pick(r, [2, 3, 4, 5]), b = ri(r, 1, 10), xx = a * ri(r, 1, 10), c = xx / a + b;
  return { pergunta: q(`x/${a} + ${b} = ${c}`), valor: xx, unidade: '', dica, conta: `x/${a} = ${c} − ${b} = ${c - b}; x = ${c - b} × ${a} = ${xx}` };
};

G.mmcmdc = (r, nv) => {
  let a, b;
  const mdc = r() < (nv === 1 ? 0.6 : nv === 2 ? 0.4 : 0.5);
  if (nv === 1) { const g = ri(r, 2, 6), [m, n] = pick(r, [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [1, 2], [1, 3]]); a = g * m; b = g * n; }
  else { do { a = ri(r, 4, nv === 2 ? 20 : 40); b = ri(r, 4, nv === 2 ? 20 : 40); } while (a === b || lcm(a, b) > (nv === 2 ? 120 : 360) || (mdc && gcd(a, b) < 2) || gcd(a, b) === Math.min(a, b) && r() < 0.7); }
  const g = gcd(a, b), m = lcm(a, b);
  const fa = fatora(a), fb = fatora(b), ps = [...new Set([...fa, ...fb].map(x => x[0]))].sort((x, y) => x - y);
  const ex = (f, p) => (f.find(x => x[0] === p) || [p, 0])[1];
  const fs = mdc ? ps.map(p => [p, Math.min(ex(fa, p), ex(fb, p))]).filter(x => x[1]) : ps.map(p => [p, Math.max(ex(fa, p), ex(fb, p))]);
  const conta = `${a} = ${fatStr(fa)}; ${b} = ${fatStr(fb)} → ${mdc ? 'MDC' : 'MMC'} = ${fatStr(fs)} = ${mdc ? g : m}`;
  const dica = mdc ? 'MDC: só os fatores comuns, com o menor expoente.' : 'MMC: todos os fatores, com o maior expoente. Atalho: múltiplos do maior até o menor dividir.';
  let pergunta = `<b>${mdc ? 'MDC' : 'MMC'}(${a}, ${b})</b>`, unidade = '';
  if (nv === 3) {
    if (mdc) { pergunta = `Barras de <b>${a} m</b> e <b>${b} m</b> serão cortadas em pedaços iguais, do maior tamanho possível, sem sobra. Tamanho de cada pedaço?`; unidade = 'm'; }
    else { pergunta = `Uma betoneira para a cada <b>${a} min</b> e outra a cada <b>${b} min</b>. Pararam juntas agora. Em quantos minutos param juntas de novo?`; unidade = 'min'; }
  }
  return { pergunta, valor: mdc ? g : m, unidade, dica, conta };
};

G.media = (r, nv) => {
  if (nv < 3) {
    const n = nv === 1 ? 3 : ri(r, 4, 5), m = nv === 1 ? ri(r, 3, 20) : ri(r, 10, 90);
    const xs = []; let s = 0;
    for (let i = 0; i < n - 1; i++) { const x = m + ri(r, -Math.min(m - 1, nv === 1 ? 4 : 15), nv === 1 ? 4 : 15); xs.push(x); s += x; }
    let last = m * n - s;
    if (nv === 2 && r() < 0.5) last += ri(r, 1, 3); // média com vírgula (quando der exata)
    if (last <= 0) return null;
    xs.push(last); s += last;
    const v = fix(s / n);
    return { pergunta: `Média de <b>${xs.join(', ')}</b>`, valor: v, unidade: '', dica: 'Some tudo e divida pela quantidade de números.', conta: `soma = ${s}; ${s} ÷ ${n} = ${fmt(v)}` };
  }
  if (r() < 0.5) {
    const n = ri(r, 3, 5), m = ri(r, 5, 9), nova = ri(r, 2, 10), s = n * m + nova, v = fix(s / (n + 1));
    return { pergunta: `A média de <b>${n}</b> notas é <b>${m}</b>. Entra uma nota <b>${nova}</b>. Nova média?`, valor: v, unidade: '', dica: 'Média × quantidade = soma. Some a nota nova e divida pela nova quantidade.', conta: `${n} × ${m} = ${n * m}; + ${nova} = ${s}; ÷ ${n + 1} = ${fmt(v)}` };
  }
  const p = [1, 2, pick(r, [1, 2, 3])], xs = p.map(() => ri(r, 3, 10)), sp = p.reduce((a, b) => a + b, 0), s = xs.reduce((a, x, i) => a + x * p[i], 0), v = fix(s / sp);
  return { pergunta: `Média ponderada: notas <b>${xs.join(', ')}</b> com pesos <b>${p.join(', ')}</b>`, valor: v, unidade: '', dica: 'Multiplique cada nota pelo peso, some e divida pela soma dos pesos.',
    conta: `${xs.map((x, i) => x + '×' + p[i]).join(' + ')} = ${s}; ÷ ${sp} = ${fmt(v)}` };
};

G.area = (r, nv) => {
  if (nv === 1) {
    const kd = pick(r, ['qa', 'qp', 'ra', 'rp']), a = ri(r, 2, 15), b = ri(r, 2, 20);
    if (kd === 'qa') return { pergunta: `Área do quadrado de lado <b>${a} m</b>`, valor: a * a, unidade: 'm²', dica: 'Área do quadrado = lado × lado.', conta: `${a} × ${a} = ${a * a} m²` };
    if (kd === 'qp') return { pergunta: `Perímetro do quadrado de lado <b>${a} m</b>`, valor: 4 * a, unidade: 'm', dica: 'Perímetro = soma dos 4 lados.', conta: `4 × ${a} = ${4 * a} m` };
    if (kd === 'ra') return { pergunta: `Área do retângulo <b>${a} m × ${b} m</b>`, valor: a * b, unidade: 'm²', dica: 'Área do retângulo = base × altura.', conta: `${a} × ${b} = ${a * b} m²` };
    return { pergunta: `Perímetro do retângulo <b>${a} m × ${b} m</b>`, valor: 2 * (a + b), unidade: 'm', dica: 'Perímetro = 2 × (base + altura).', conta: `2 × (${a} + ${b}) = ${2 * (a + b)} m` };
  }
  if (nv === 2) {
    const kd = pick(r, ['ta', 'ta', 'tp', 'rd', 'rdp']);
    if (kd === 'tp') { const t = pick(r, TERNOS), k = ri(r, 1, 3), [a, b, c] = t.map(x => x * k), v = a + b + c; return { pergunta: `Perímetro do triângulo de lados <b>${a} m</b>, <b>${b} m</b> e <b>${c} m</b>`, valor: v, unidade: 'm', dica: 'Perímetro = soma de todos os lados.', conta: `${a} + ${b} + ${c} = ${v} m` }; }
    if (kd === 'ta') { const b = ri(r, 2, 20), hh = ri(r, 2, 15), v = fix(b * hh / 2); return { pergunta: `Área do triângulo de base <b>${b} m</b> e altura <b>${hh} m</b>`, valor: v, unidade: 'm²', dica: 'Triângulo = base × altura ÷ 2 (metade do retângulo).', conta: `${b} × ${hh} = ${b * hh}; ÷ 2 = ${fmt(v)} m²` }; }
    const a = fix(ri(r, 3, 19) / 2), b = ri(r, 2, 12);
    if (kd === 'rd') { const v = fix(a * b); return { pergunta: `Área do retângulo <b>${fmt(a)} m × ${b} m</b>`, valor: v, unidade: 'm²', dica: 'Com 0,5: faça a parte inteira e some a metade do outro lado.', conta: `${fmt(a)} × ${b} = ${fmt(v)} m²` }; }
    const v = fix(2 * (a + b)); return { pergunta: `Perímetro do retângulo <b>${fmt(a)} m × ${b} m</b>`, valor: v, unidade: 'm', dica: 'Perímetro = 2 × (base + altura).', conta: `2 × (${fmt(a)} + ${b}) = ${fmt(v)} m` };
  }
  const kd = pick(r, ['pa', 'aq', 'sobra']);
  if (kd === 'pa') { const a = ri(r, 3, 15), b = ri(r, 3, 15), P = 2 * (a + b); return { pergunta: `Retângulo de perímetro <b>${P} m</b> e um lado de <b>${a} m</b>. Área?`, valor: a * b, unidade: 'm²', dica: 'Metade do perímetro = soma de dois lados vizinhos. Ache o outro lado e multiplique.', conta: `${P} ÷ 2 = ${a + b}; outro lado = ${a + b} − ${a} = ${b}; ${a} × ${b} = ${a * b} m²` }; }
  if (kd === 'aq') { const a = ri(r, 3, 20); return { pergunta: `Quadrado de área <b>${a * a} m²</b>. Perímetro?`, valor: 4 * a, unidade: 'm', dica: 'Lado = raiz da área. Depois 4 × lado.', conta: `√${a * a} = ${a}; 4 × ${a} = ${4 * a} m` }; }
  const A = ri(r, 10, 30), B = ri(r, 10, 40), c = ri(r, 4, A - 2), d = ri(r, 4, B - 2), v = A * B - c * d;
  return { pergunta: `Terreno <b>${A} m × ${B} m</b> com casa de <b>${c} m × ${d} m</b>. Área livre?`, valor: v, unidade: 'm²', dica: 'Área total menos a área ocupada.', conta: `${A * B} − ${c * d} = ${v} m²` };
};

const TERNOS = [[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17]];
G.pitagoras = (r, nv) => {
  const k = nv === 1 ? 1 : nv === 2 ? pick(r, [1, 2, 3]) : pick(r, [0.5, 1.5, 2, 10, 4]);
  const base = nv === 1 ? pick(r, [TERNOS[0], TERNOS[2]]) : pick(r, k === 1 ? TERNOS : [TERNOS[0], TERNOS[1], TERNOS[3]]);
  const [a, b, c] = base.map(x => fix(x * k));
  const dica = 'Procure o terno: 3-4-5 (e múltiplos 6-8-10, 9-12-15), 5-12-13, 8-15-17.';
  const tern = `${base.join('-')}` + (k !== 1 ? ` × ${fmt(k)} = ${fmt(a)}-${fmt(b)}-${fmt(c)}` : '');
  const ctxs = nv === 3;
  if (nv === 1 || r() < 0.4) {
    const q = ctxs ? `Laje retangular de <b>${fmt(a)} m × ${fmt(b)} m</b>. Diagonal?` : `Catetos <b>${fmt(a)}</b> e <b>${fmt(b)}</b>. Hipotenusa?`;
    return { pergunta: q, valor: c, unidade: ctxs ? 'm' : '', dica, conta: `${fmt(a)}² + ${fmt(b)}² = ${fmt(a * a)} + ${fmt(b * b)} = ${fmt(c * c)}; √ = ${fmt(c)} (terno ${tern})` };
  }
  const q = ctxs ? `Escada de <b>${fmt(c)} m</b> com o pé a <b>${fmt(a)} m</b> da parede. Até que altura chega?` : `Hipotenusa <b>${fmt(c)}</b> e um cateto <b>${fmt(a)}</b>. Outro cateto?`;
  return { pergunta: q, valor: b, unidade: ctxs ? 'm' : '', dica, conta: `${fmt(c)}² − ${fmt(a)}² = ${fmt(c * c)} − ${fmt(a * a)} = ${fmt(b * b)}; √ = ${fmt(b)} (terno ${tern})` };
};

G.potraiz = (r, nv) => {
  const kd = pick(r, nv === 1 ? ['q', 'rq', 'p10'] : nv === 2 ? ['c', 'p2', 'rq2', 'rc', 'p3'] : ['dq', 'rdq', 'neg', 'rc', 'p10n']);
  if (kd === 'q') { const n = ri(r, 2, 15); return { pergunta: `<b>${n}<sup>2</sup></b>`, valor: n * n, unidade: '', dica: 'Ao quadrado = o número vezes ele mesmo.', conta: `${n} × ${n} = ${n * n}` }; }
  if (kd === 'rq') { const n = ri(r, 2, 15); return { pergunta: `<b>√${n * n}</b>`, valor: n, unidade: '', dica: 'Raiz quadrada: que número vezes ele mesmo dá isso?', conta: `${n} × ${n} = ${n * n} → √${n * n} = ${n}` }; }
  if (kd === 'p10') { const n = ri(r, 2, 6), v = 10 ** n; return { pergunta: `<b>10<sup>${n}</sup></b>`, valor: v, unidade: '', dica: '10 elevado a n = 1 seguido de n zeros.', conta: `1 seguido de ${n} zeros = ${fmt(v)}` }; }
  if (kd === 'c') { const n = ri(r, 2, 6); return { pergunta: `<b>${n}<sup>3</sup></b>`, valor: n ** 3, unidade: '', dica: 'Ao cubo = o número 3 vezes: n × n × n.', conta: `${n} × ${n} = ${n * n}; × ${n} = ${n ** 3}` }; }
  if (kd === 'p2') { const n = ri(r, 3, 10); return { pergunta: `<b>2<sup>${n}</sup></b>`, valor: 2 ** n, unidade: '', dica: 'Vá dobrando: 2, 4, 8, 16, 32, 64, 128, 256, 512, 1.024.', conta: `2 dobrado ${n - 1} vezes = ${fmt(2 ** n)}` }; }
  if (kd === 'p3') { const n = ri(r, 2, 5); return { pergunta: `<b>3<sup>${n}</sup></b>`, valor: 3 ** n, unidade: '', dica: 'Vá triplicando: 3, 9, 27, 81, 243.', conta: `3 triplicado ${n - 1} vezes = ${3 ** n}` }; }
  if (kd === 'rq2') { const n = ri(r, 11, 25); return { pergunta: `<b>√${n * n}</b>`, valor: n, unidade: '', dica: 'Olhe o último algarismo para saber o fim da raiz e estime pela dezena (ex.: 20² = 400).', conta: `${n} × ${n} = ${n * n} → ${n}` }; }
  if (kd === 'rc') { const n = ri(r, 2, nv === 2 ? 6 : 10); return { pergunta: `<b>∛${n ** 3}</b>`, valor: n, unidade: '', dica: 'Raiz cúbica: que número multiplicado 3 vezes por ele mesmo dá isso?', conta: `${n} × ${n} × ${n} = ${n ** 3} → ${n}` }; }
  if (kd === 'dq') { const n = pick(r, [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.1, 1.2, 1.5]), v = fix(n * n), m = Math.round(n * 10);
    return { pergunta: `<b>(${fmt(n)})<sup>2</sup></b>`, valor: v, unidade: '', dica: 'Faça sem vírgula e depois conte as casas: (0,3)² → 3² = 9 com 2 casas = 0,09.', conta: `${m}² = ${m * m}; 2 casas → ${fmt(v)}` }; }
  if (kd === 'rdq') { const n = pick(r, [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.1, 1.2, 1.5]), q = fix(n * n), m = Math.round(n * 10);
    return { pergunta: `<b>√${fmt(q)}</b>`, valor: n, unidade: '', dica: 'Tire a vírgula: √0,49 → √49 = 7; a raiz tem metade das casas → 0,7.', conta: `√${m * m} = ${m}; 1 casa → ${fmt(n)}` }; }
  if (kd === 'neg') { const [b, e] = pick(r, [[10, 1], [10, 2], [2, 1], [2, 2], [4, 1], [5, 1], [5, 2], [20, 1], [25, 1], [50, 1]]), v = fix(1 / b ** e);
    return { pergunta: `<b>${b}<sup>-${e}</sup></b>`, valor: v, unidade: '', dica: 'Expoente negativo: inverta a base. a⁻ⁿ = 1 ÷ aⁿ.', conta: `1 ÷ ${b}${sup(e)} = 1 ÷ ${b ** e} = ${fmt(v)}` }; }
  const n = ri(r, 1, 2), v = fix(10 ** -n);
  return { pergunta: `<b>10<sup>-${n}</sup></b>`, valor: v, unidade: '', dica: '10⁻ⁿ = 0, com a vírgula andando n casas: 10⁻² = 0,01.', conta: `1 ÷ ${10 ** n} = ${fmt(v)}` };
};

/* ---------- API ---------- */
export function gerar(tipo, nivel, rnd = Math.random) {
  const t = TIPO[tipo] || TIPOS[0];
  const nv = Math.max(1, Math.min(t.nivelMax, Math.round(nivel) || 1));
  for (let i = 0; i < 80; i++) {
    const o = G[t.k](rnd, nv);
    if (!o || !limpo(o.valor) || !o.pergunta) continue;
    return { tipo: t.k, nivel: nv, pergunta: o.pergunta, valor: r2(o.valor), tol: o.tol || 0, unidade: o.unidade || '', dica: o.dica, conta: o.conta };
  }
  return { tipo: t.k, nivel: nv, pergunta: '<b>10% de 200</b>', valor: 20, tol: 0, unidade: '', dica: '10%: divida por 10.', conta: '200 ÷ 10 = 20' };
}

/* escolhe o próximo tipo (mais peso para os nunca vistos e os de menor acerto) */
export function proximo(estado, rnd = Math.random, opts = {}) {
  const st = (estado && estado.tipos) || {};
  const lvl = k => { const o = st[k]; return Math.max(1, Math.min(TIPO[k].nivelMax, (o && o.nivel) || 1)); };
  if (opts.so && TIPO[opts.so]) return { tipo: opts.so, nivel: lvl(opts.so) };
  const cand = TIPOS.filter(t => t.k !== opts.evitar);
  const w = cand.map(t => { const o = st[t.k]; if (!o || !o.n) return 3; return 1 + 3 * (1 - o.ok / o.n) + (o.seq < 0 ? 1 : 0); });
  let x = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cand.length; i++) { x -= w[i]; if (x < 0) return { tipo: cand[i].k, nivel: lvl(cand[i].k) }; }
  const k = cand[cand.length - 1].k;
  return { tipo: k, nivel: lvl(k) };
}

/* registra a resposta: sobe o nível após 3 acertos seguidos, desce após 2 erros seguidos */
export function registrar(estado, k, acertou) {
  const o = estado.tipos[k] || (estado.tipos[k] = { n: 0, ok: 0, nivel: 1, seq: 0 });
  const max = (TIPO[k] || { nivelMax: 3 }).nivelMax;
  o.n++; if (acertou) o.ok++;
  o.seq = acertou ? (o.seq > 0 ? o.seq + 1 : 1) : (o.seq < 0 ? o.seq - 1 : -1);
  let mudou = 0;
  if (o.seq >= 3) { if (o.nivel < max) { o.nivel++; mudou = 1; } o.seq = 0; }
  else if (o.seq <= -2) { if (o.nivel > 1) { o.nivel--; mudou = -1; } o.seq = 0; }
  return mudou;
}

/* tipos em que o aluno mais erra (só os que já tiveram erro) */
export function piores(estado, n = 3) {
  const st = (estado && estado.tipos) || {};
  return TIPOS.filter(t => st[t.k] && st[t.k].n > st[t.k].ok)
    .map(t => ({ ...t, n: st[t.k].n, ok: st[t.k].ok, taxa: st[t.k].ok / st[t.k].n }))
    .sort((a, b) => a.taxa - b.taxa || b.n - a.n).slice(0, n);
}
