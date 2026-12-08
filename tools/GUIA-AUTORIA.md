# Guia de autoria do conteúdo (data/topics/<id>.json)

## Para quem é
Um engenheiro civil formado que vai prestar **VUNESP – Prefeitura de Guaratinguetá/SP (21/02/2027), cargo Engenheiro Civil**.
Prova: 50 questões de múltipla escolha, **5 alternativas**, 3 h, sem calculadora: 25 Específicas, 10 Português, 10 Matemática, 5 Informática.
Cadastro reserva: só os primeiros colocados são chamados, então o alvo é 85%+ de acerto.
Ele é **aprendiz visual e tem TDAH**. Estuda no iPhone, com AirPods, **dentro do ônibus (1 h ida, 1 h volta) e não consegue ler em movimento (enjoa)**: no ônibus ele OUVE a aula narrada olhando palavras-chave grandes e figuras, responde flashcards em áudio e questões curtas lidas em voz alta. Leitura longa e contas no papel ficam para 15 dias de férias (4 a 5 h por dia). Declara dificuldade em Matemática e nas Específicas; é médio em Português e bom em Informática.

Consequências para a escrita:
- **Aulas curtas**: 5 a 8 telas, 3 a 5 minutos. Uma ideia por tela. Prefira mais aulas curtas a poucas aulas longas.
- **Recuperação ativa o tempo todo**: um "quiz" a cada 2 ou 3 telas; nunca mais de 3 telas seguidas só de explicação.
- **Gancho primeiro**: comece cada aula por uma pergunta, um caso de obra ou o erro que derruba candidatos; depois a regra.
- **Visual antes de verbal**: esquema, tabela pequena, figura ou mnemônico sempre que existir um jeito de mostrar em vez de dizer. Telas "conceito" com no máximo ~90 palavras.
- Ensine do zero o que for preciso, sem enrolação: regra → por que funciona → exemplo → armadilha da banca.
- Linguagem direta, em português do Brasil, tratando o leitor por "você". Sem saudações, sem "vamos lá", sem emojis.
- Números "redondos" e contas que saem de cabeça sempre que possível (a prova não permite calculadora e a VUNESP escolhe números que fecham).
- Tudo que for regra de norma/lei deve trazer a referência (ex.: "NBR 6118:2023, item 7.4.7.2"; "NR-18, item 18.x"; "Lei 14.133/2021, art. 140").
- **Questões**: pelo menos metade deve ser "ouvível" — enunciado de até ~350 caracteres e alternativas de até ~80 caracteres, sem tabela, resolvível de cabeça — porque é o que ele consegue fazer no ônibus. As demais (contas longas, textos, tabelas) ficam para as férias.

## Formato do arquivo
JSON UTF-8 válido, um objeto:

```json
{
  "id": "m03",
  "materia": "mat",
  "titulo": "Porcentagem",
  "resumo": ["4 a 10 frases-chave; cada uma é um <b>fato ou regra</b> que cai na prova"],
  "normas": ["(opcional) NBR 6118:2023 – Projeto de estruturas de concreto"],
  "licoes": [
    {
      "id": "m03-l1",
      "titulo": "Título curto da lição",
      "min": 8,
      "telas": [
        { "t": "conceito", "titulo": "…", "html": "…" },
        { "t": "exemplo", "titulo": "…", "enunciado": "…", "passos": ["…", "…"], "resposta": "…" },
        { "t": "quiz", "pergunta": "…", "alternativas": ["…", "…", "…", "…"], "correta": 1, "explicacao": "…" },
        { "t": "dica", "titulo": "Como a VUNESP cobra", "html": "…" }
      ]
    }
  ],
  "flashcards": [ { "id": "m03-f1", "frente": "pergunta curta", "verso": "resposta atômica" } ],
  "questoes": [
    {
      "id": "m03-q1",
      "sub": "aumentos sucessivos",
      "dif": 2,
      "calc": "mental",
      "enunciado": "…",
      "alternativas": ["…", "…", "…", "…", "…"],
      "correta": 3,
      "explicacao": "…",
      "fonte": "(opcional) NBR 5626:2020, item 5.2"
    }
  ]
}
```

### Lições (`licoes`)
- 5 a 8 telas cada (máximo 10); `min` = minutos estimados (3 a 6). Ids `<topico>-l1`, `-l2`…
- Tipos de tela:
  - `conceito`: explicação. Use listas, uma tabela pequena ou uma fórmula em destaque.
  - `exemplo`: problema resolvido revelado **um passo por toque**. 2 a 8 `passos`, cada um com UMA operação e a justificativa ("por quê"). `resposta` fecha com o resultado e a checagem.
  - `quiz`: teste rápido de 2 a 5 alternativas (ordem fixa, não é embaralhado). `explicacao` diz por que a certa é certa e qual erro leva às erradas.
  - `dica`: "olho na banca" — pegadinha, atalho de cálculo, mnemônico.
- Sequência boa: conceito (gancho) → exemplo → quiz → conceito → exemplo → quiz → dica. Toda lição tem ao menos 2 quizzes; em Matemática, ao menos 2 exemplos.
- A última lição de cada tópico deve fechar com uma tela `dica` resumindo "o que decorar".

### Flashcards
- Atômicos: uma pergunta, uma resposta curta (até ~40 palavras). Bons para valores normativos, definições, fórmulas, "qual a diferença entre X e Y".
- Ids `<topico>-f1`…

### Questões (`questoes`)
- **Inéditas**, no estilo VUNESP (veja `fontes/analise/<materia>.md`): enunciado contextualizado, comando claro ("assinale a alternativa correta", "é correto afirmar que"), 5 alternativas plausíveis e do mesmo tamanho/forma. Não copie questões de provas.
- `correta`: índice 0–4 da alternativa certa em `alternativas`. **Exatamente uma** correta, sem ambiguidade.
- As alternativas são **embaralhadas** na tela. Portanto:
  - nunca escreva "alternativa A", "letra C", "item (b)" em enunciado ou explicação: refira-se ao conteúdo ("a opção que cita 2,5 cm está errada porque…");
  - proibido "todas as anteriores", "nenhuma das alternativas", "as duas acima";
  - não prefixe alternativas com letras;
  - em questões de afirmações I, II, III, as alternativas devem ser do tipo "I e II, apenas".
- A questão precisa ser **resolúvel só pelo texto**. Figura (SVG) é opcional e apenas ilustra; todos os dados devem estar escritos.
- Distratores vêm de erros reais: esquecer de converter unidade, aplicar o percentual sobre a base errada, confundir valores de norma vizinhos, inverter conceito. Na explicação, diga qual erro leva a cada distrator relevante.
- `explicacao`: resolução completa e didática (passos numerados em contas), 60 a 250 palavras. Para normas, cite o item.
- `dif`: 1 fácil, 2 média (maioria, nível da prova), 3 difícil. Distribua ~25% / 50% / 25%.
- `calc`: `"mental"` se dá para resolver de cabeça ou com contas curtas (é o que ele faz no ônibus; alvo ≥ 60% das questões); `"papel"` se precisa de rascunho.
- `sub`: subtópico em poucas palavras. Cubra todos os subtópicos do edital listados para o tópico.
- `fonte`: norma/lei e item que sustentam o gabarito, quando houver.
- Varie a posição da correta entre 0 e 4.

### Textos-base (só Português, opcional)
Questões de interpretação e de gramática contextualizada podem compartilhar um texto. Declare-os no tópico e referencie na questão:

```json
"textos": [ { "id": "p01-t1", "titulo": "Título", "autoria": "Texto original, escrito para este material", "html": "<p>…</p>" } ],
"questoes": [ { "id": "p01-q1", "texto": "p01-t1", "…": "…" } ]
```
- Textos de 120 a 260 palavras, no perfil que a VUNESP usa (crônica, artigo de opinião, reportagem, divulgação científica, tirinha descrita em palavras).
- Escreva textos **originais** (autoria: "Texto original, escrito para este material") ou use trechos de obras em **domínio público** (Machado de Assis, Lima Barreto, Eça de Queirós etc., citando autor e obra). Não reproduza textos protegidos de jornais, revistas ou autores contemporâneos.
- 3 a 6 questões por texto.

## Marcação permitida nos textos
Os campos de texto aceitam HTML simples. **Não** use Markdown nem LaTeX.
- Tags: `b i em strong u sup sub br p ul ol li table thead tbody tr th td code span div` e SVG (`svg g line rect circle ellipse path polygon polyline text tspan`).
- Sem atributos `style`, `href`, `src`, `on*`.
- Classes disponíveis:
  - `<div class="formula">σ = M·y / I</div>` — fórmula em destaque (uma linha).
  - `<span class="frac"><span>3</span><span>4</span></span>` — fração empilhada.
  - `<div class="callout">…</div>` — alerta/pegadinha.
  - `<code>` — valor ou expressão curta em linha.
- Matemática em Unicode: × ÷ · ± ≤ ≥ ≠ ≈ √ π Δ σ τ γ φ ° ² ³ ½ ¼ ¾; expoentes/índices com `<sup>` e `<sub>`. Decimais com vírgula (1,5), milhar com ponto (1.500). Unidades do SI com espaço (25 MPa, 3,0 m).
- SVG: só `viewBox` (sem width/height), traços com `stroke="currentColor"` e `fill="none"` ou `fill="currentColor"`, textos com `fill="currentColor"` e `font-size` entre 11 e 14 num viewBox de ~320 de largura. Simples e legível no celular.

## Narração e mídia (etapa posterior, feita pelo roteirista)
Depois que o conteúdo é auditado, um roteirista acrescenta, sem mudar o conteúdo:
- em cada tela: `fala` (narração para ser OUVIDA) e, em telas conceito/dica, `pontos` (2 a 4 palavras-chave de até 70 caracteres que aparecem grandes na tela enquanto a voz explica); em exemplos, `falaPassos` (uma narração por passo) e `falaResposta`; em quizzes, `falaResposta`;
- `fig`: figura SVG opcional da tela;
- no tópico: `mapa` (mapa visual: `centro` + 3 a 6 `ramos`, cada um com `titulo` e 2 a 5 `itens` de até 60 caracteres).
Regras da narração: frases curtas, tom de professor conversando; números SEMPRE em algarismos (25, 1,5) e somente os que já estão no texto da tela; nada de símbolos (% × = / ² √) nem abreviações de unidade: escreva "por cento", "vezes", "é igual a", "sobre", "megapascais", "metros quadrados". O validador recusa narração com número ausente do texto verificado.

## Rigor
- Não invente número de norma, item, valor ou artigo. Se não tiver certeza e não conseguir confirmar em busca, escreva em nível conceitual sem o número.
- Use a edição vigente das normas e leis e cite o ano (ex.: NBR 6118:2023, NBR 9050:2020, NBR 5626:2020, NBR 6122:2022, NR-18 de 2020 em vigor desde 2021, Lei 14.133/2021). Se a banca ainda cobra edição antiga em algum ponto, avise na `dica`.
- Refaça cada conta antes de gravar. Em Matemática, confira que a resposta é exatamente uma das alternativas e que nenhum distrator também satisfaz o enunciado.


### Se o WebSearch estiver indisponível (limite de buscas da sessão atingido)
Não tente contornar o limite com outros buscadores, proxies ou leitores de terceiros. Faça assim:
1. **Mantenha o que é consagrado e você sabe com segurança** (fórmulas, definições, valores clássicos de norma muito cobrados). Não apague nem esvazie conteúdo correto só porque não pôde pesquisar: material sem os números que a banca cobra não serve ao aluno.
2. **Registre para verificação posterior**: grave/complete `work/verificar/<id>.md` com uma linha por afirmação normativa ou numérica que não foi conferida em fonte ("onde aparece | afirmação | norma, item e edição"). Uma rodada posterior, com busca, confere essa lista.
3. **O que você NÃO sabe com segurança**: escreva em nível conceitual, sem o número, e registre a dúvida na mesma lista.
4. Você pode consultar diretamente **fontes oficiais por URL conhecida** (não é busca): planalto.gov.br (leis e decretos), gov.br/trabalho-e-emprego (NRs), conama.mma.gov.br, al.sp.gov.br (legislação paulista), support.microsoft.com, support.google.com.

## Conferência
Depois de gravar, rode `node tools/validate.mjs <id>` na raiz do projeto e corrija até não haver nenhum `ERRO` (avisos devem ser tratados quando fizerem sentido).
