# QA — Node.js

Ferramentas de qualidade do Modern Tracking Stack. Tudo aqui deriva do contrato
(`tracking-plan/events.yaml`); nenhuma regra de tracking é reescrita em código.

## Comandos

```bash
cd qa
npm install                 # primeira vez
npm run generate            # regenera schema, dataLayer e amostras de ingestão
npm run check               # falha se algum artefato gerado estiver desatualizado
npm run validate -- <arq>   # valida um arquivo de eventos capturados
npm test                    # check + testes automatizados do QA
npm run dq:negative         # teste negativo de Data Quality (requer dbt/.venv)
```

## Scripts

| Script | Papel | Fase |
|--------|-------|------|
| `generate-schema.js` | Gera `tracking-plan/schema.json` do contrato | 1 |
| `generate-datalayer.js` | Gera spec e exemplos da dataLayer, validando-os | 2 |
| `validate-events.js` | Valida eventos capturados contra o schema | 3 |
| `generate-ingestion-samples.js` | Gera a amostra do export GA4, o CSV de custo e a amostra corrompida da Fase 7, validando os eventos | 4, 7 |
| `dq-negative.js` | Roda o dbt sobre a amostra corrompida e confere quais testes reagem | 7 |

## Validador de eventos

Entrada: um arquivo JSON com uma lista de eventos no formato da dataLayer.

```json
[ { "event": "add_to_cart", "params": { "item_id": "SKU-123", "quantity": 2, "value": 119.8, "currency": "BRL" } } ]
```

Saída: uma linha por evento e um resumo. Código de saída `1` se houver qualquer
evento inválido, para servir de portão no CI (Fase 8).

```
✓ #0 page_view
✗ #2 purchase → params.email: fora do contrato
✗ #4 view_item → params.currency: formato inválido (esperado ^[A-Z]{3}$)

7 eventos · 0 válidos · 7 inválidos
```

O que é recusado:

| Problema | Exemplo | Mensagem |
|----------|---------|----------|
| Parâmetro obrigatório ausente | `add_to_cart` sem `value` | `obrigatório e ausente` |
| Tipo errado | `quantity: "2"` | `deveria ser integer` |
| Parâmetro fora do contrato | `email` no `purchase` (PII) | `fora do contrato` |
| Evento inexistente | `addToCart` | `valor não existe no contrato` |
| Formato inválido | `currency: "reais"` | `formato inválido` |
| Abaixo do mínimo | `quantity: 0`, `value: -59.9` | `deve ser >= …` |

## Fixtures e testes

- `fixtures/valid-events.json` — uma sessão completa válida (6 eventos).
- `fixtures/invalid-events.json` — 7 erros reais de coleta, um por evento.
- `test/ingestion.test.js` — amostras de ingestão e configuração do Airbyte (Fase 4).
- `test/dbt-staging.test.js` — liga a staging do dbt ao contrato: todo parâmetro
  vira coluna, toda coluna está documentada (Fase 5).
- `test/metrics.test.js` — toda coluna citada no dicionário de métricas existe
  no mart indicado (Fase 6).
- `test/validate-events.test.js` — testes com o runner nativo do Node
  (`node:test`, sem dependência extra): válidos aceitos, cada inválido recusado
  pelo motivo exato, payloads da Fase 2 aceitos e códigos de saída da CLI.
