# Roteiro — Building a Modern Tracking Stack #05

Fase 4 — Ingestão. Fatos para guiar o ditado; não é texto para publicar.

## Opções de título

1. Seus dados de marketing precisam se encontrar no warehouse
2. Ingestão sem credenciais: GA4 e Airbyte num projeto que roda offline
3. Do evento ao warehouse: como os dados do site e de mídia chegam ao BigQuery

## O problema

- Eventos do site e custo de mídia nascem em sistemas diferentes (GA4 e
  plataformas de anúncio).
- Sem os dois no mesmo lugar, não dá para responder "quanto essa campanha
  trouxe de receita por real investido?" (ROAS).
- Problema extra do projeto: ele precisa rodar sem credenciais (ADR 0003), mas
  a ingestão real depende de GA4, BigQuery e Airbyte.

## O conceito (uma ou duas frases)

- Ingestão = trazer dados crus das fontes para o warehouse, sem transformar.
- GA4 tem export nativo para BigQuery: uma tabela por dia (`events_YYYYMMDD`),
  com os parâmetros do evento numa lista chave/valor (`event_params`).
- Airbyte = ferramenta de ELT que conecta uma fonte a um destino.

## O que foi feito

- `qa/generate-ingestion-samples.js` gera, com seed fixa:
  - `ingestion/ga4/sample/events_sample.ndjson`: eventos no formato do export
    GA4 (NDJSON, campos aninhados);
  - `ingestion/airbyte/data/ad_spend.csv`: custo por dia e campanha.
- `ingestion/airbyte/source.json`, `destination.json`, `connection.json`:
  configuração no formato da API pública do Airbyte.
  - Fonte: conector File lendo o CSV pela URL raw do GitHub.
  - Destino: BigQuery, dataset `raw_marketing`, carga `Standard`.
  - Conexão: stream `ad_spend`, `full_refresh_overwrite`, manual.
- `ingestion/airbyte/apply.js`: mostra o plano por padrão; com `--apply`, cria
  fonte, destino e conexão pela API (token via Application do Airbyte Cloud).
- Segredos só como `${VARIAVEL}`, nunca commitados.
- Decisões registradas no ADR 0008.

## Resultados reais

- Amostra: 7 dias, 70 sessões, 171 eventos, 10 compras.
  - Por evento: 70 `page_view`, 52 `view_item`, 19 `add_to_cart`,
    13 `begin_checkout`, 10 `purchase`, 7 `sign_up`.
  - Compras por campanha: 3 de `bf_remarketing`, 2 de `bf_search_brand`,
    5 sem campanha (orgânico ou direto).
- CSV de custo: 14 linhas (7 dias × 2 campanhas pagas).
- Todos os 171 eventos passam no validador da Fase 3 (o mesmo contrato).
- 10 testes novos, 15 no total, todos passando. Entre eles:
  - campanhas pagas iguais nas duas fontes;
  - nenhum segredo nos JSONs;
  - `--apply` chama a API na ordem certa (token → fonte → destino → conexão),
    testado com o Airbyte simulado, sem rede.
- A configuração **não foi aplicada** numa instância real ainda.

## Decisões e trade-offs

- NDJSON em vez de CSV para a amostra GA4: mantém `event_params` aninhado como
  no export real; custo: a Fase 5 precisa desaninhar.
- Conector File + CSV no GitHub em vez de Google Ads / Meta Ads: real e
  reproduzível, sem conta de anúncios; custo: menos realista que um conector
  de anúncios.
- JSON + script Node.js em vez de Terraform: sem ferramenta nova na stack para
  criar três recursos.
- Carga `Standard` em vez de GCS Staging: sem bucket nem chaves HMAC; adequado
  ao volume pequeno.
- Parâmetros automáticos do GA4 (`ga_session_id`, `ga_session_number`) ficam
  fora do contrato e são ignorados na validação.

## Problemas encontrados

- Antes de escrever a configuração, os nomes de campo do Airbyte foram
  conferidos na documentação e na especificação dos conectores (File,
  BigQuery), em vez de escritos de memória.
- Primeira versão da amostra: `ga_session_id` com datas de 2024, enquanto os
  eventos eram de novembro de 2026. No GA4, ele é o início da sessão em
  segundos. Corrigido; hoje um teste confere a coerência de datas.
- Questão aberta: o dbt precisa de um warehouse para executar, mesmo com
  seeds. Como rodar a Fase 5 sem BigQuery ainda não está decidido.

## Próxima edição

- Fase 5 — dbt staging: desaninhar `event_params` e transformar o dado cru em
  tabelas limpas, e decidir como o dbt roda num projeto offline.

## Perguntas para guiar o ditado

1. Por que juntar dado de comportamento com dado de custo é o que interessa
   para marketing?
2. Como você explicaria `event_params` (a lista chave/valor) para alguém que
   nunca abriu o export do GA4?
3. Por que gerar dados de exemplo em vez de usar dados reais? O que isso ganha
   e o que perde?
4. Qual das decisões (NDJSON, conector File, script em vez de Terraform) você
   defenderia numa entrevista, e por quê?
5. O que você aprendeu nesta fase?
6. O que falta para a configuração do Airbyte rodar de verdade?

## Sugestões visuais

- Capa: duas fontes (um ícone de site e um de anúncio) com setas para um
  mesmo armazém, e um cadeado aberto ao lado, indicando "sem credenciais".
- Diagrama: `site → GTM → GA4 → BigQuery (events_YYYYMMDD)` e
  `ad_spend.csv → Airbyte (File → BigQuery) → raw_marketing.ad_spend`,
  convergindo para "Fase 6: ROAS por campanha".
