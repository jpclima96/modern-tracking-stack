# Airbyte — custo de mídia

Traz `data/ad_spend.csv` (custo por dia e campanha) para o BigQuery
(`raw_marketing.ad_spend`) usando o Airbyte Cloud.

| Arquivo | O que define |
|---------|--------------|
| `source.json` | Conector **File**, CSV lido por HTTPS da URL raw do GitHub (branch `main`) |
| `destination.json` | **BigQuery**, dataset `raw_marketing`, carga `Standard` |
| `connection.json` | Stream `ad_spend`, `full_refresh_overwrite`, sincronização manual |
| `apply.js` | Mostra o plano ou cria tudo pela API pública |
| `data/ad_spend.csv` | O dado em si (gerado e testado em `qa/`) |

Os arquivos seguem o formato da API pública (`POST /v1/sources`,
`/v1/destinations`, `/v1/connections`). Segredos aparecem só como
`${VARIAVEL}` e nunca são commitados.

## Pré-requisitos

- O CSV precisa estar na branch `main` de um repositório **público** (a URL do
  `source.json` aponta para lá).
- Um projeto Google Cloud com um dataset `raw_marketing` e uma service account
  com permissão de escrita no BigQuery.
- No Airbyte Cloud: **User settings → Applications** → crie uma Application e
  guarde `client_id` e `client_secret`.

## Ver o plano (sem rede, sem segredos)

```bash
node ingestion/airbyte/apply.js
```

## Aplicar pela API

```bash
export AIRBYTE_CLIENT_ID=...  AIRBYTE_CLIENT_SECRET=...  AIRBYTE_WORKSPACE_ID=...
export GCP_PROJECT_ID=...     GCP_SERVICE_ACCOUNT_JSON="$(cat chave.json)"
node ingestion/airbyte/apply.js --apply
```

Cada `--apply` cria recursos novos; rodar duas vezes duplica.

## Ou criar pela interface

Os mesmos valores, campo a campo:

1. **Sources → New source → File**: Dataset Name `ad_spend`, File Format `csv`,
   Storage Provider `HTTPS: Public Web`, URL = `url` do `source.json`.
2. **Destinations → New destination → BigQuery**: Project ID, Dataset Location
   `US`, Default Dataset ID `raw_marketing`, Loading Method
   `Batched Standard Inserts`, Service Account Key JSON.
3. **Connections → New connection**: escolha os dois, stream `ad_spend`,
   modo **Full refresh | Overwrite**, agenda **Manual**.

## Situação

A configuração usa os nomes de campo confirmados na documentação e na
especificação dos conectores (dezembro de 2026), mas ainda **não foi aplicada**
numa instância real. Testes em `qa/test/ingestion.test.js` cobrem o formato,
a ausência de segredos e a ordem das chamadas à API (com o Airbyte simulado).
