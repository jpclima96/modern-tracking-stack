# ADR 0009 — dbt offline com DuckDB

- **Status:** Aceito
- **Data:** 2026-12-21
- **Substitui em parte:** [ADR 0003](./0003-ambiente-offline.md) — só o trecho
  "a modelagem dbt roda sobre seeds". O resto do ADR 0003 continua valendo.
- **Resolve:** a questão aberta do [ADR 0008](./0008-desenho-da-ingestao.md).

## Contexto

O dbt só executa modelos e testes conectado a um banco de dados. O ADR 0003
previa "modelagem sobre seeds", mas seeds também precisam de um banco para
serem carregadas. Ou seja, sem BigQuery, nada rodaria.

Além disso, seeds são CSV. O export do GA4 tem campos aninhados
(`event_params` é uma lista de chave/valor), que um CSV não representa sem
achatar e descaracterizar o dado.

O projeto precisa rodar sem credenciais: aqui, no CI e em qualquer clone.

## Decisão

O projeto dbt tem dois **targets** (`dbt/profiles.yml`):

| Target | Motor | Fontes |
|--------|-------|--------|
| `offline` (padrão) | DuckDB, num arquivo local | Lê direto as amostras de `ingestion/` |
| `prod` | BigQuery | `analytics_<id>.events_*` e `raw_marketing.ad_spend` |

- **BigQuery continua sendo o warehouse e a fonte de verdade** (ADR 0001). O
  DuckDB é só o motor de execução offline.
- **Sem seeds.** No target `offline`, as fontes usam `external_location`: o
  DuckDB lê o NDJSON do GA4 e o CSV de custo da Fase 4. Há uma única cópia de
  cada dado de exemplo, em `ingestion/`.
- **Modelos escritos uma vez.** As diferenças de SQL entre os dois bancos ficam
  em três macros com `adapter.dispatch` (`dbt/macros/cross_db.sql`): extrair um
  parâmetro de `event_params`, converter microssegundos em timestamp e ler a
  data `YYYYMMDD`. O resto usa as macros multi-banco do próprio dbt.
- **dbt Core 1.12.8** (Apache 2.0), com `dbt-duckdb` e `dbt-bigquery`, versões
  fixas em `dbt/requirements.txt`.
- O dbt é um programa em Python. O projeto **não escreve** Python: só instala o
  dbt num ambiente isolado (`dbt/.venv`). A regra "sem Python" (CLAUDE.md)
  continua valendo para o código do projeto.
- `duckdb_float_as_double: true` e `send_anonymous_usage_stats: false` em
  `dbt_project.yml`: FLOAT de 8 bytes como no BigQuery, e nada de telemetria.

## Consequências

- Modelos e testes dbt rodam de verdade, sem credenciais (`dbt build` passa
  com 2 modelos e 21 testes na Fase 5).
- **O target `prod` só é validado por `dbt parse`.** O `dbt compile` no
  BigQuery exige autenticação real. O SQL específico do BigQuery nas macros
  nunca foi executado. Roda pela primeira vez quando houver credenciais.
- Diferenças entre os bancos são um risco permanente. Toda função nova que não
  existir nos dois precisa de macro com dispatch.
- O DuckDB entra na stack. Ele é instalado junto com o dbt, sem serviço nem
  servidor.

## Alternativas consideradas

- **Só compilar, sem executar**: os testes dbt não rodariam até existir
  BigQuery, e o Definition of Done exige testes passando.
- **BigQuery Sandbox**: gratuito e fiel ao prod, mas exige credenciais que não
  dá para usar com segurança neste ambiente nem num clone qualquer.
- **Seeds em CSV achatado**: exigiria uma segunda cópia dos dados, num formato
  diferente do export real.
- **dbt v2 (motor Fusion)**: é o padrão para projetos novos desde 2026. A
  documentação consultada não confirmou suporte ao DuckDB, requisito desta
  decisão. O código do projeto segue a sintaxe da v1, que a v2 diz suportar
  quase integralmente; migrar fica como opção futura.
