# ADR 0005 — Regras de qualidade no contrato de tracking

- **Status:** Aceito
- **Data:** 2026-12-07
- **Estende:** [ADR 0002](./0002-tracking-contract-first.md) (não substitui)

## Contexto

Até a Fase 2, o contrato (`tracking-plan/events.yaml`) declarava só tipo e
obrigatoriedade. Isso deixava passar erros de coleta comuns que têm o tipo
certo e o valor errado: `currency: "reais"`, `quantity: 0`, `value: -59.9`.
Na Fase 3, ao construir o validador de eventos, era preciso decidir onde essas
regras moram.

## Decisão

O contrato passa a aceitar regras de qualidade **opcionais** por parâmetro:

- `pattern` (só para `string`) — expressão regular;
- `minimum` (só para `integer`/`number`) — menor valor aceito.

O gerador (`qa/generate-schema.js`) repassa as regras ao `schema.json` e
recusa combinações incoerentes. Regras aplicadas agora: `currency` com
`^[A-Z]{3}$`; `price`/`value` ≥ 0; `quantity`/`num_items` ≥ 1.

## Consequências

- As regras continuam com fonte de verdade única (o YAML); o validador não
  reescreve nenhuma regra em código.
- Erros de valor passam a ser barrados **na coleta**, antes do warehouse.
- O conjunto de regras é deliberadamente pequeno. Regras que dependem de vários
  eventos ou do histórico (ex.: `transaction_id` duplicado) ficam para a Fase 7,
  no dbt, onde os dados estão juntos.

## Alternativas consideradas

- **Só tipo e obrigatoriedade, regras no dbt (Fase 7)**: o erro só apareceria
  depois de entrar no warehouse.
- **Regras escritas no código do validador**: duplicaria a fonte de verdade.
- **Suporte a todo o vocabulário do JSON Schema**: mais poder do que o projeto
  precisa; aumentaria a superfície do contrato sem necessidade.
