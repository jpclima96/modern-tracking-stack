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
└── tests/                    # testes singulares
```

## Modelos

| Modelo | Grão | O que faz |
|--------|------|-----------|
| `stg_ga4__events` | 1 linha por evento | Desaninha `event_params` nos parâmetros do contrato e nos automáticos do GA4; converte data e timestamp; gera `event_key` |
| `stg_marketing__ad_spend` | 1 linha por dia e campanha | Tipa as colunas do CSV de custo; gera `ad_spend_key` |

Staging só limpa e tipa. Sessões, funil e ROAS ficam para `intermediate` e
`marts` (Fase 6).

## Testes

- 19 testes genéricos nos `.yml` (`unique`, `not_null`, `accepted_values`).
- 2 testes singulares: cada staging tem o mesmo número de linhas da fonte.
- Em `qa/test/dbt-staging.test.js` (Node.js), a staging é amarrada ao
  contrato: todo parâmetro de `tracking-plan/events.yaml` precisa virar
  coluna, toda coluna precisa estar documentada, e os `accepted_values` de
  `event_name` precisam ser exatamente os eventos do contrato.

Resultado offline: `PASS=23 WARN=0 ERROR=0` (2 modelos + 21 testes).
