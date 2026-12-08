# Guia de autoria do TREINO (roteiros, resolução guiada, certo/errado)

O treino é a camada de **prática interativa** de um tópico já auditado. Ele fica em arquivo próprio
(`data/treino/<id>.json`), separado do tópico. **Você não ensina fato novo**: tudo sai do material auditado
em `data/topics/<id>.json` (resumo, lições, flashcards, questões e suas explicações).

## Para quem é
Engenheiro civil, aprendiz visual, com TDAH, com dificuldade em Matemática e nas Específicas. Estuda no celular
(iPhone, 375 px) no ônibus, em toques curtos, e com papel e caneta nas férias. Prova VUNESP, sem calculadora,
50 questões de 5 alternativas. O que ele mais precisa: **saber por onde começar** uma questão e **não errar a montagem**.

## Formato do arquivo
```json
{
  "id": "m05",
  "roteiros": [
    { "id": "m05-r1", "titulo": "Regra de três composta",
      "reconhecer": "Três ou mais grandezas variando juntas: operários, dias, horas por dia, peças.",
      "passos": ["Monte a tabela: uma coluna por grandeza, a incógnita na última.", "Compare cada coluna com a da incógnita: direta ou inversa?", "Inverta as razões inversas e multiplique.", "Isole x e confira a ordem de grandeza."],
      "armadilha": "Tratar toda grandeza como direta: mais operários = MENOS dias.",
      "exemplo": "m05-q12" }
  ],
  "guiadas": [
    { "id": "m05-g1", "q": "m05-q12", "roteiro": "m05-r1",
      "passos": [
        { "tipo": "escolha", "pergunta": "O que a questão pede?", "opcoes": ["Sacos da 1ª compra", "Sacos da 2ª compra", "Dias de ração"], "correta": 1, "dica": "Releia a última frase do enunciado.", "explica": "Pede a 2ª compra, que tem 4 sacos a mais que a 1ª." },
        { "tipo": "numero", "pergunta": "Quantos cães × dias a 1ª compra alimenta?", "valor": 120, "unidade": "cão-dias", "dica": "Multiplique os cães pelos dias.", "explica": "15 × 8 = 120 cão-dias." }
      ],
      "fecho": "Chame de n a 1ª compra: n/120 = (n + 4)/180, então n = 8. A pergunta era a 2ª: 8 + 4 = 12 sacos." }
  ],
  "vf": [
    { "id": "m05-v1", "afirmacao": "Em uma regra de três, dobrar o número de operários reduz pela metade o tempo da obra.", "certo": true, "porque": "Operários e tempo são inversamente proporcionais: o produto se mantém." }
  ]
}
```
Campos de texto aceitam HTML simples: `b i sup sub code span.frac`. Sem tabela, sem figura, sem Markdown, sem LaTeX
(matemática em Unicode: × ÷ ² √ ≥). No JSON, número decimal usa ponto (`"valor": 12.5`); no texto, vírgula (12,5).
Nunca cite letra de alternativa (o app embaralha as alternativas).

## Roteiros de resolução ("como atacar")
- Um roteiro por **molde de questão** que a banca cobra no tópico (veja `fontes/analise/<matéria>.md` e o campo `sub` das questões).
  Matemática: 3 a 5. Específicas com cálculo: 2 a 4. Específicas conceituais: 1 a 3 (ex.: "como julgar afirmações I, II, III sobre a NR-18").
- `reconhecer` (até 180 caracteres): as pistas do enunciado que dizem "é este molde".
- `passos`: 3 a 6 ações, na ordem em que se faz no papel, cada uma com até 140 caracteres e começando por verbo no imperativo.
- `armadilha` (até 180): o erro que a banca espera.
- `exemplo`: id de uma questão do tópico que segue o roteiro (opcional).

## Resolução guiada
Cada guiada conduz o aluno por UMA questão do banco do tópico (`"q"`), do enunciado até a alternativa correta.
- Escolha questões que representem cada roteiro; prefira as de rascunho (`calc: "papel"`) e as mais parecidas com prova.
  Matemática: 10 a 12 guiadas por tópico. Específicas com cálculo: 5 a 8. Específicas conceituais: 0 a 3. Não use questão com texto-base.
  Não repita a mesma questão. Indique o `roteiro` quando houver.
- **3 a 8 passos. Cada passo é UMA decisão que o aluno precisa tomar**, na ordem em que se resolve:
  1. o que a questão pede / quais são as grandezas (quase sempre o primeiro passo);
  2. a montagem: qual relação, fórmula ou equação usar. Aqui as opções erradas são as montagens erradas clássicas;
  3. as contas intermediárias, uma por passo (`numero`);
  4. o resultado final, que tem de ser a alternativa correta.
  Nada de passo de enfeite ("Vamos começar?") nem passo com duas contas.
- `tipo: "escolha"`: 2 a 4 `opcoes` curtas (até 100 caracteres), `correta` = índice. As erradas são erros reais, não absurdos.
- `tipo: "numero"`: `valor` (número exato), `tol` (tolerância; omita se exato), `unidade` (até 14 caracteres, sem tags). Peça números
  que dão para calcular de cabeça ou no papel em uma conta.
- `dica` (até 170): empurra sem entregar. `explica` (até 280): a conta ou a regra daquele passo, aparece depois da resposta.
- `fecho` (até 260): o caminho inteiro em duas ou três frases e o erro típico.
- **O último passo tem de dar a alternativa correta**: se for `numero`, o valor aparece nela; se for `escolha`, a opção certa é o texto dela.
- Refaça todas as contas. A resolução tem de bater com a `explicacao` auditada da questão.

## Certo ou errado
Afirmações curtas para julgar em um toque. Servem para fixar regras, valores e pegadinhas.
- Matemática: 12 a 16 (propriedades, quando usar cada método, contas de um passo). Específicas: 24 a 30, cobrindo o resumo,
  os flashcards e as lições, na proporção do que a banca cobra.
- Cada afirmação testa UM fato e é autossuficiente (não diga "segundo o texto" nem "na questão anterior"). 20 a 190 caracteres.
- Entre 40% e 60% certas. A afirmação errada troca **um** elemento (o número, o agente, a norma, o sentido, a condição) do jeito
  que a banca troca. Não use erro grosseiro nem pegadinha de redação.
- Evite "sempre", "nunca", "somente" em afirmação certa.
- `porque` (15 a 240 caracteres): o fato correto, com o valor certo. Os números do `porque` (e os da afirmação certa) têm de
  existir no material auditado: o validador recusa número de fora.
- **Não baseie afirmação em valor não conferido**: se `data/conferir.json` tiver uma lista para este tópico, não use aqueles valores.

## Conferência
1. Grave o rascunho em `work/treino/<id>.json` e rode `node tools/validate-treino.mjs <id> --draft` até dar OK.
2. Uma resolução cega independente (arquivo gerado por `node tools/blind-treino.mjs <id>`) responde cada passo e julga cada afirmação.
3. O editor compara (`node tools/blind-treino.mjs --compare <id>`), corrige o rascunho e publica com `node tools/blind-treino.mjs --merge <id>`.
