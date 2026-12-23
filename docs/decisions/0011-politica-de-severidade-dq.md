# ADR 0011 — Política de severidade de Data Quality

- **Status:** Aceito
- **Data:** 2026-12-23

## Contexto

Até a Fase 6, todo teste do dbt tinha a mesma consequência: falhar o build.
A Fase 7 acrescenta verificações sobre o conjunto dos dados: atraso, dias
faltando, duplicidade na origem, funil quebrado, fontes divergentes e
outliers. Nem todas justificam parar o pipeline. Algumas indicam dado
corrompido; outras são sinais que os modelos já contornam ou que pedem
contexto humano.

Também era preciso provar que as verificações pegam o que dizem pegar, e
verificar freshness com uma amostra de datas fixas.

## Decisão

- **Duas severidades:**
  - **erro** quando a violação corrompe métricas;
  - **aviso** (`severity: warn`) quando é sinal para investigar.
  - Só entra teste com ação clara quando dispara.
  - O catálogo fica em `docs/data-quality.md`.
- **Gate pelo grafo do dbt:** um erro num modelo impede a construção de tudo o
  que depende dele. Não há lógica extra; é o comportamento do `dbt build`.
- **Freshness com data de referência** (`var('as_of')`): o relógio em prod; a
  data fixa `offline_as_of` no target offline. Implementado como teste
  singular, em vez do `dbt source freshness`.
- **Teste negativo:** uma amostra corrompida, gerada pelo mesmo gerador
  determinístico, e `qa/dq-negative.js`, que confere pelo `run_results.json`
  que exatamente os testes esperados reagem. Daqui em diante, toda verificação
  de qualidade nova ganha um problema plantado nessa amostra e entra no teste
  negativo (regra registrada no `CLAUDE.md`, seção 12).
- **Sem pacotes externos:** o teste genérico `accepted_range` é escrito no
  projeto.

## Consequências

- Um export parado ou um dia faltando impede que métricas sejam publicadas
  sobre dado incompleto.
- Avisos não bloqueiam: dependem de alguém olhar. Sem CI e sem alerta
  (Fase 8), hoje só aparecem na saída do `dbt build`.
- Como os testes de erro bloqueiam os modelos seguintes, os avisos dos marts
  não rodam quando a staging falha. Por isso o teste negativo tem dois
  cenários: um prova o gate, o outro prova os avisos.
- O teste negativo depende do ambiente do dbt, por isso fica fora do
  `npm test` e roda com `npm run dq:negative`.

## Alternativas consideradas

- **Tudo como erro:** mais simples, mas um purchase duplicado (já tratado
  pelos modelos) pararia o pipeline inteiro.
- **`dbt source freshness` só em prod:** recurso nativo, mas não roda nem é
  testável offline.
- **dbt-expectations / Elementary:** bibliotecas maduras de testes e
  observabilidade, mas dependências novas para necessidades que cabem em
  poucos testes escritos no projeto.
- **Testar só na amostra boa:** mostraria que nada falha quando está tudo
  certo, sem provar que algo falha quando está errado.
