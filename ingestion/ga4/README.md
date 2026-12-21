# GA4 → BigQuery

## Em produção: export nativo

1. No GA4: **Admin → Product links → BigQuery links → Link**.
2. Escolha o projeto do Google Cloud e a localização dos dados.
3. Marque a exportação **Daily** (diária). A opção **Streaming** gera também
   tabelas intraday, com custo adicional.
4. Confirme. O GA4 cria o dataset `analytics_<property_id>` e passa a gravar uma
   tabela por dia: `events_YYYYMMDD`.

Nenhuma configuração deste repositório é necessária para o export: ele é ligado
na interface do GA4. Os eventos chegam com os nomes e parâmetros definidos no
contrato (`tracking-plan/events.yaml`), porque o GTM (Fase 2) envia exatamente
esses parâmetros.

## Offline: a amostra

`sample/events_sample.ndjson` imita o export: uma linha JSON por evento.
Gerada por `qa/generate-ingestion-samples.js` (seed fixa, 7 dias, 70 sessões,
171 eventos, 10 compras).

Campos incluídos (subconjunto do schema real do export):

| Campo | Exemplo | Observação |
|-------|---------|------------|
| `event_date` | `"20261105"` | data do evento, texto `YYYYMMDD` |
| `event_timestamp` | `1793890836871834` | microssegundos desde 1970 (UTC) |
| `event_name` | `"purchase"` | nome do evento do contrato |
| `event_params` | `[{"key":"value","value":{"double_value":159.8}}]` | lista chave/valor; o tipo define a coluna (`string_value`, `int_value`, `double_value`) |
| `user_pseudo_id` | `"902624557.1793890601"` | identificador anônimo do navegador |
| `device.category` | `"mobile"` | |
| `geo.country` | `"Brazil"` | |
| `collected_traffic_source` | `{"manual_source":"google","manual_medium":"cpc","manual_campaign_name":"bf_search_brand"}` | campanha do evento |
| `platform` | `"WEB"` | |

Além dos parâmetros do contrato, cada evento traz `ga_session_id` e
`ga_session_number`, que o GA4 adiciona sozinho. Eles ficam fora do contrato
e são ignorados na validação.

O export real tem muitos outros campos (ex.: `items`, `ecommerce`,
`traffic_source`). Só entram na amostra os que os modelos do projeto usam.
