# dbt — transformação

Transforma os dados crus da ingestão em modelos limpos e testados. Roda em dois
targets ([ADR 0009](../docs/decisions/0009-dbt-offline-com-duckdb.md)):

| Target | Motor | Fontes | Credenciais |
|--------|-------|--------|-------------|
| `offline` (padrão) | DuckDB local (`mts.duckdb`) | Amostras de `ingestion/` | Nenhuma |
| `prod` | BigQuery | Export GA4 + `raw_marketing.ad_spend` | Service account |

## Rodar offline

```bash
cd dbt
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/dbt build          # cria os modelos e roda os testes
```

Rode sempre de dentro de `dbt/`: as fontes offline usam caminhos relativos a
essa pasta.

## Rodar em prod (BigQuery)

```bash
export GCP_PROJECT_ID=...  GCP_KEYFILE_PATH=/caminho/chave.json
export GA4_DATASET=analytics_<property_id>   # dataset criado pelo export do GA4
.venv/bin/dbt build --target prod
```

O target `prod` ainda não foi executado contra um BigQuery real; sem
credenciais, só o `dbt parse --target prod` foi verificado.

## Estrutura

```
dbt/
├── dbt_project.yml
├── profiles.yml              # targets offline e prod
├── requirements.txt          # versões fixas do dbt e adaptadores
├── macros/cross_db.sql       # diferenças BigQuery × DuckDB
├── models/staging/
│   ├── ga4/                  # stg_ga4__events
│   └── marketing/            # stg_marketing__ad_spend
├── models/intermediate/      # int_ga4__orders, int_ga4__sessions
├── models/marts/             # fct_sessions, fct_orders, fct_campaign_performance_daily
├── analyses/campaign_roas.sql  # exemplo de consumo: ROAS por campanha
└── tests/                    # testes singulares (contagem e reconciliação)
```

## Modelos

| Modelo | Grão | O que faz |
|--------|------|-----------|
| `stg_ga4__events` | 1 linha por evento | Desaninha `event_params` nos parâmetros do contrato e nos automáticos do GA4; converte data e timestamp; gera `event_key` |
| `stg_marketing__ad_spend` | 1 linha por dia e campanha | Tipa as colunas do CSV de custo; gera `ad_spend_key` |
| `int_ga4__orders` | 1 linha por transação | Remove compras duplicadas (primeiro `purchase` de cada `transaction_id`) |
| `int_ga4__sessions` | 1 linha por sessão | Origem do primeiro evento (ADR 0010), etapas do funil, pedidos e receita |
| `fct_sessions` | 1 linha por sessão | Sessões prontas para métricas de funil |
| `fct_orders` | 1 linha por pedido | Pedidos com a campanha da sessão |
| `fct_campaign_performance_daily` | dia × campanha | Custo, cliques e impressões ao lado de sessões, pedidos e receita |

Staging só limpa e tipa; a lógica fica em `intermediate`; `marts` são as
tabelas de consumo. As métricas estão definidas em
[`docs/metrics/metrics.md`](../docs/metrics/metrics.md).

```bash
.venv/bin/dbt show --select campaign_roas   # ROAS, CPA, CTR e CPC por campanha
```

## Testes

- 53 testes genéricos nos `.yml` (`unique`, `not_null`, `accepted_values`,
  `relationships` e o genérico do projeto `accepted_range`, em
  `tests/generic/`).
- 10 testes singulares:
  - contagem fonte = staging (2);
  - reconciliação entre camadas (3);
  - Data Quality da Fase 7 (5): freshness, dia faltando, compra duplicada na
    origem, compra sem checkout, campanha sem custo.
- 1 teste unitário do dbt: `int_ga4__orders` remove uma compra duplicada.
- Severidade (erro bloqueia, aviso investiga) e catálogo completo em
  [`docs/data-quality.md`](../docs/data-quality.md).
- Em `qa/test/dbt-staging.test.js` (Node.js), a staging é amarrada ao
  contrato: todo parâmetro de `tracking-plan/events.yaml` precisa virar
  coluna, toda coluna precisa estar documentada, e os `accepted_values` de
  `event_name` precisam ser exatamente os eventos do contrato.

Resultado offline: `PASS=71 WARN=0 ERROR=0` (7 modelos, 53 genéricos, 10
singulares, 1 unitário). O teste negativo (`cd qa && npm run dq:negative`)
roda o mesmo projeto sobre uma amostra corrompida. Em `qa/test/metrics.test.js`, toda coluna citada no
dicionário de métricas precisa existir no mart indicado.
