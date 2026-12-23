# Data Quality

Como o projeto garante que dado ruim não vira métrica. Decisões em
[ADR 0005](./decisions/0005-regras-de-qualidade-no-contrato.md) (regras na
coleta) e [ADR 0011](./decisions/0011-politica-de-severidade-dq.md)
(severidade e gate no warehouse).

## Duas linhas de defesa

| Onde | Ferramenta | Pega | Não pega |
|------|------------|------|----------|
| **Coleta** | `qa/validate-events.js` contra o contrato | Evento fora do contrato: parâmetro faltando, tipo errado, formato, mínimo, campo não declarado (ex.: e-mail) | Problemas que só aparecem no conjunto |
| **Warehouse** | testes do dbt | Dia faltando, dado atrasado, duplicidade, funil quebrado, fontes divergentes, valores implausíveis, perda entre camadas | — |

A amostra corrompida da Fase 7 mostra a diferença: os 151 eventos dela
**passam** no validador de coleta, e mesmo assim cinco problemas são pegos no
warehouse.

## Política de severidade

- **Erro (bloqueia):** a violação corrompe métricas. O `dbt build` falha e
  nada que dependa do modelo com erro é construído. É o princípio
  "qualidade como gate" do `CLAUDE.md`.
- **Aviso (investigar):** sinal de problema que os modelos já contornam, ou
  que precisa de contexto humano para decidir. O build continua.

Regra para criar um teste novo: só entra se houver uma ação clara quando ele
disparar. Teste sem ação vira ruído.

## Catálogo de verificações

### Erros

| Teste | Camada | Protege contra | O que fazer |
|-------|--------|----------------|-------------|
| `assert_events_are_fresh` | staging | Export do GA4 parado: último evento mais velho que 48 h | Verificar o link GA4 → BigQuery e o export do dia |
| `assert_no_missing_event_days` | staging | Dia sem eventos no meio da série | Reprocessar o dia ou registrar o buraco antes de publicar métricas diárias |
| `assert_*_matches_source` (2) | staging | Linha perdida ou duplicada entre fonte e staging | Revisar o SQL da staging |
| `assert_orders_match_distinct_transactions` | marts | Pedido perdido ou contado duas vezes | Revisar `int_ga4__orders` |
| `assert_revenue_reconciles_across_marts` | marts | Receita diferente entre pedidos, sessões e campanhas | Revisar joins e atribuição |
| `assert_spend_reconciles_with_staging` | marts | Custo perdido no mart de campanhas | Revisar o join do mart de campanhas |
| `fct_orders_revenue_nao_negativa` | marts | Receita negativa | Investigar a origem; o contrato já exige `value` ≥ 0 |
| genéricos (`unique`, `not_null`, `relationships`, `accepted_values`) | todas | Chave duplicada, campo obrigatório vazio, órfão, valor fora da lista | Depende do campo |
| unitário `int_ga4__orders_remove_compra_duplicada` | intermediate | Regressão na deduplicação de pedidos | Revisar `int_ga4__orders` |

### Avisos

| Teste | Camada | Sinal | O que fazer |
|-------|--------|-------|-------------|
| `warn_duplicate_purchases_at_source` | staging | O mesmo `transaction_id` chegou mais de uma vez (os marts já deduplicam) | Avisar o time de tracking: página de confirmação disparando `purchase` em recarga |
| `warn_purchase_without_checkout` | marts | Sessão com compra e sem `begin_checkout` | Verificar a tag de `begin_checkout` no GTM |
| `warn_campaign_without_spend` | marts | Campanha nas sessões que não existe no custo de mídia | Corrigir a UTM ou carregar o custo da campanha |
| `warn_fct_orders_revenue_acima_do_teto` | marts | Pedido acima de R$ 10.000 | Confirmar se é real antes de publicar receita |

## Freshness com data de referência

`assert_events_are_fresh` compara o último evento com uma data de referência:

- **prod:** o relógio (`current_timestamp`);
- **offline:** `offline_as_of` em `dbt_project.yml` (dia seguinte à amostra fixa);
- qualquer target: `--vars '{as_of: "AAAA-MM-DD HH:MM:SS"}'`.

Limite: `freshness_max_hours` (48 h; o export diário do GA4 chega no dia
seguinte).

## Teste negativo

`qa/dq-negative.js` (`npm run dq:negative`) roda o `dbt build` sobre
`qa/fixtures/dq/events_bad.ndjson`, a amostra com cinco problemas plantados, e
confere pelo `run_results.json` que **exatamente** os testes esperados reagem:

| Cenário | Esperado | Resultado |
|---------|----------|-----------|
| **gate** (amostra inteira, referência 4 dias após o fim) | 2 erros na staging, 1 aviso, nenhum mart construído | 2 erros, 1 aviso, 40 testes sem rodar, 0/3 marts |
| **avisos** (sem os 2 testes de erro) | 4 avisos, marts construídos, mais nada | 4 avisos, 3/3 marts |

Na amostra boa, o `dbt build` passa sem erros e sem avisos.
