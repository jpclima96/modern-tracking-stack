# Architecture Decision Records (ADRs)

Registro das decisões arquiteturais do projeto. Cada ADR é imutável depois de
aceito; para mudar uma decisão, crie um novo ADR que a substitua (`Supersedes`).

| ADR | Título | Status |
|-----|--------|--------|
| [0001](./0001-warehouse-e-transformacao.md) | Warehouse (BigQuery) e transformação (dbt) | Aceito |
| [0002](./0002-tracking-contract-first.md) | Tracking contract-first | Aceito |
| [0003](./0003-ambiente-offline.md) | Ambiente offline por padrão | Aceito (seeds → 0009) |
| [0004](./0004-airbyte-real.md) | Airbyte como conexão real e versionada | Aceito |
| [0005](./0005-regras-de-qualidade-no-contrato.md) | Regras de qualidade no contrato de tracking | Aceito |
| [0006](./0006-newsletter-em-tres-formatos.md) | Newsletter em três formatos | Substituído pelo 0007 |
| [0007](./0007-newsletter-roteiro-e-texto-ditado.md) | Newsletter: roteiro + texto ditado pelo autor | Aceito |
| [0008](./0008-desenho-da-ingestao.md) | Desenho da camada de ingestão | Aceito |
| [0009](./0009-dbt-offline-com-duckdb.md) | dbt offline com DuckDB | Aceito |
| [0010](./0010-atribuicao-pela-sessao.md) | Atribuição pela sessão | Aceito |
| [0011](./0011-politica-de-severidade-dq.md) | Política de severidade de Data Quality | Aceito |

Formato de cada ADR: **Contexto → Decisão → Consequências → Alternativas**.
