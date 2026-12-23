# Roteiro — Building a Modern Tracking Stack #08

Fase 7 — Data Quality avançada. Fatos para guiar o ditado; não é texto para
publicar.

## Opções de título

1. Seus testes provam que o dado está certo, ou só que nada falhou?
2. O dado passou no contrato e mesmo assim estava errado
3. Erro ou aviso: quando um teste de dados deve parar o pipeline

## O problema

- Até a Fase 6, os testes olhavam cada dado isolado: tipo, nulo, único.
- Muitos problemas reais só aparecem no conjunto: um dia inteiro faltando,
  export parado, compra duplicada, funil que não fecha, UTM com erro de
  digitação, valor absurdo.
- Um teste que nunca falhou não prova nada: pode estar quebrado.

## O conceito (uma ou duas frases)

- Duas linhas de defesa: o contrato barra evento malformado na coleta; o
  warehouse pega o que só aparece no conjunto.
- Severidade: erro bloqueia (corrompe métrica); aviso pede investigação.
- Teste negativo: plantar o problema de propósito e confirmar que o teste certo
  reage.

## O que foi feito

- 5 testes singulares novos no dbt:
  - freshness;
  - dia faltando;
  - compra duplicada na origem;
  - compra sem checkout;
  - campanha sem custo.
- Teste genérico reutilizável `accepted_range`, escrito no projeto, sem pacote
  externo. Usado em `fct_orders.revenue`: mínimo 0 (erro) e teto de R$ 10.000
  (aviso).
- Freshness com data de referência configurável (`as_of`): o relógio em prod,
  uma data fixa offline.
- Amostra corrompida `qa/fixtures/dq/events_bad.ndjson`, gerada pelo mesmo
  gerador, com 5 problemas plantados.
- `qa/dq-negative.js`: roda o dbt sobre ela e confere pelo `run_results.json`
  quais testes reagiram.
- `docs/data-quality.md`: política de severidade e catálogo, com o que fazer
  quando cada teste dispara. ADR 0011.

## Resultados reais

- Amostra boa: `dbt build` com `PASS=71 WARN=0 ERROR=0`.
- Amostra corrompida: os 151 eventos passam no validador de coleta da Fase 3,
  e mesmo assim os 5 problemas são pegos no warehouse.
- Teste negativo, cenário "gate":
  - 2 erros (freshness e dia faltando) e 1 aviso (compra duplicada);
  - 40 testes não rodaram porque dependiam do dado bloqueado;
  - 0 de 3 marts construídos.
- Teste negativo, cenário "avisos" (sem os 2 testes de erro): 4 avisos, cada
  um pelo seu problema, 3 de 3 marts construídos, nada além disso.

## Decisões e trade-offs

- Duas severidades em vez de tudo como erro: uma compra duplicada (que os
  modelos já tratam) não para o pipeline; um dia faltando para.
- Freshness como teste com `as_of` em vez de `dbt source freshness`: roda e é
  testável offline; custo: não usa o recurso nativo do dbt.
- Sem dbt-expectations ou Elementary: menos dependência; custo: escrever os
  testes à mão.
- Teste negativo fora do `npm test`: depende do ambiente do dbt; roda com
  `npm run dq:negative` (e no CI da Fase 8).

## Problemas encontrados

- A primeira versão do teste negativo esperava ver os 6 problemas numa
  execução só. Falhou: os 2 erros na staging fizeram o dbt pular tudo que
  vinha depois, então os avisos dos marts nunca rodaram.
  - Não era bug: era o gate funcionando ("qualidade como gate", CLAUDE.md).
  - O teste passou a ter dois cenários: um prova o gate, o outro prova os
    avisos.
- O teste de freshness não compilou na primeira vez: o controle de espaço do
  Jinja (`{%-`) comeu a quebra de linha e colou o SQL num comentário.

## Próxima edição

- Fase 8 — CI/CD: rodar contrato, QA, dbt e o teste negativo a cada push no
  GitHub Actions.

## Perguntas para guiar o ditado

1. Que tipo de erro passa no contrato de coleta e só aparece no warehouse?
2. Como você decide se um teste deve bloquear ou só avisar?
3. Por que um teste que nunca falhou não prova nada?
4. O que o "erro" do primeiro teste negativo ensinou sobre o gate?
5. O que você aprendeu nesta fase?

## Sugestões visuais

- Capa: duas peneiras em sequência (coleta e warehouse); na segunda ficam
  presas pedras que passaram pela primeira, com etiquetas como "dia faltando"
  e "UTM errada".
- Diagrama: amostra boa → dbt build → 71 verde; amostra corrompida → cenário
  gate (staging vermelha, marts cinza) e cenário avisos (marts construídos,
  4 avisos amarelos).
