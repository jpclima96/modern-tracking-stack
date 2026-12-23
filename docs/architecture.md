# Arquitetura

> Documento **vivo**. Atualize-o sempre que a arquitetura mudar, no mesmo PR.
> Decisões relevantes são registradas em [`decisions/`](./decisions/).

## Visão de camadas

```
[ Coleta ]        Site exemplo → GTM → GA4              Tracking Engineering
     │            dataLayer padronizado (contract-first)
     ▼
[ Ingestão ]      GA4 → BigQuery (export nativo)         Marketing Data Eng.
     │            Airbyte → BigQuery (fontes extras)
     ▼
[ Transformação ] dbt sobre BigQuery                     Analytics Engineering
     │            staging → intermediate → marts
     ▼
[ Qualidade ]     dbt tests + contratos + QA (Node.js)   Data Quality
     │
     ▼
[ Medição ]       Marts + dicionário de métricas          Measurement
```

## Papel de cada camada

| Camada        | Entrada                | Saída                     | Ferramenta      |
|---------------|------------------------|---------------------------|-----------------|
| Coleta        | Interação do usuário   | Eventos no dataLayer/GA4  | GTM, GA4, JS    |
| Ingestão      | GA4 + fontes externas  | Tabelas cruas no BigQuery | GA4 export, Airbyte |
| Transformação | Tabelas cruas          | Models limpos e de negócio| dbt, SQL        |
| Qualidade     | Eventos e models       | Aprovação/bloqueio        | dbt tests, Node.js |
| Medição       | Marts                  | KPIs documentados         | dbt, Markdown   |

## Fluxo do dado (contract-first)

1. Um evento nasce em `tracking-plan/events.yaml` (o contrato), com tipos,
   obrigatoriedade e regras de qualidade ([ADR 0005](./decisions/0005-regras-de-qualidade-no-contrato.md)).
2. O contrato dirige a implementação no **GTM/dataLayer**.
3. O **QA (Node.js)** valida eventos capturados contra `tracking-plan/schema.json`.
4. Eventos aprovados chegam ao **BigQuery** (GA4 export / Airbyte).
5. O **dbt** transforma: `staging` (limpeza 1:1) → `intermediate` (lógica) → `marts` (negócio).
6. **Testes dbt** e contratos garantem qualidade antes de cada avanço de camada:
   erros bloqueiam os modelos seguintes, avisos sinalizam
   ([Data Quality](./data-quality.md), [ADR 0011](./decisions/0011-politica-de-severidade-dq.md)).
7. **Marts** (`fct_sessions`, `fct_orders`, `fct_campaign_performance_daily`) e o
   [dicionário de métricas](./metrics/metrics.md) entregam KPIs confiáveis, com
   atribuição pela sessão ([ADR 0010](./decisions/0010-atribuicao-pela-sessao.md)).

## Princípios arquiteturais fixos

Não podem ser substituídos sem um novo ADR justificando o motivo:

- **BigQuery é a única fonte de verdade** (warehouse central).
- **dbt é a única ferramenta de transformação** — nenhum SQL de produção fora dele.
- **Contract-first**: `tracking-plan/` é a fonte de verdade da coleta.
- **Offline por padrão**: dbt roda em DuckDB sobre as amostras de `ingestion/` (ADR 0009); conexões reais são passos documentados.
- **Sem aplicação web** além de um HTML estático mínimo para demonstrar o GTM.
- **Sem Python**: QA/utilitários em Node.js; transformação em SQL/dbt.
- **Qualidade é gate**: dados que falham em testes não avançam de camada.

## Modo offline vs. produção

| Aspecto        | Offline (padrão do repo)      | Produção (documentada)          |
|----------------|-------------------------------|---------------------------------|
| Fonte de dados | Amostras em `ingestion/` (NDJSON do export GA4 + CSV de custo) | GA4 export + Airbyte no BigQuery|
| Execução dbt   | DuckDB local, target `offline` (ADR 0009) | BigQuery, target `prod`         |
| Credenciais    | Nenhuma necessária            | Service account GCP             |

Ver [ADR 0003](./decisions/0003-ambiente-offline.md),
[ADR 0004](./decisions/0004-airbyte-real.md),
[ADR 0008](./decisions/0008-desenho-da-ingestao.md) (desenho da ingestão) e
[ADR 0009](./decisions/0009-dbt-offline-com-duckdb.md) (dbt offline com DuckDB).
