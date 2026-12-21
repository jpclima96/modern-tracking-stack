# Ingestão

Como os dados chegam ao BigQuery. Desenho completo no
[ADR 0008](../docs/decisions/0008-desenho-da-ingestao.md).

```
site → GTM → GA4 ──(export diário)──► BigQuery: analytics_<property_id>.events_YYYYMMDD
ad_spend.csv ──(Airbyte: File → BigQuery)──► BigQuery: raw_marketing.ad_spend
```

| Caminho | Produção | Offline (este repositório) |
|---------|----------|----------------------------|
| Eventos do site | Export nativo GA4 → BigQuery ([ga4/](./ga4/)) | `ga4/sample/events_sample.ndjson` |
| Custo de mídia | Airbyte Cloud ([airbyte/](./airbyte/)) | `airbyte/data/ad_spend.csv` |

Os dois arquivos de exemplo são gerados por `qa/generate-ingestion-samples.js`
(determinístico) e testados em `qa/test/ingestion.test.js`:

- todo evento da amostra GA4 cumpre o contrato de tracking;
- as campanhas pagas são as mesmas nas duas fontes (para calcular ROAS na Fase 6);
- a configuração do Airbyte não contém segredos.

```bash
cd qa
npm run generate   # regenera schema, dataLayer e amostras de ingestão
npm test           # checks de consistência + testes
```
