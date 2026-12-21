# ADR 0008 — Desenho da camada de ingestão

- **Status:** Aceito
- **Data:** 2026-12-21
- **Detalha:** [ADR 0003](./0003-ambiente-offline.md) e [ADR 0004](./0004-airbyte-real.md) (não substitui)

## Contexto

A Fase 4 precisa trazer dois tipos de dado ao BigQuery: os eventos do site
(GA4) e uma fonte de marketing complementar (via Airbyte, ADR 0004). O
repositório roda offline (ADR 0003), então a fase também precisa produzir dados
de exemplo que imitem o que chegaria ao warehouse.

O autor usa Airbyte Cloud, e o repositório é público.

## Decisão

**Eventos do site — export nativo do GA4.**
- Em produção: GA4 → BigQuery (dataset `analytics_<property_id>`, tabelas
  `events_YYYYMMDD`), configurado na interface do GA4 (passo a passo em
  `ingestion/ga4/README.md`).
- Offline: `ingestion/ga4/sample/events_sample.ndjson`, gerada por
  `qa/generate-ingestion-samples.js`. Uma linha JSON por evento, no formato do
  export: `event_params` como lista de chave/valor, `collected_traffic_source`
  com a campanha. NDJSON preserva os campos aninhados, que um CSV perderia.
- Os parâmetros que o GA4 adiciona sozinho (`ga_session_id`,
  `ga_session_number`) ficam fora do contrato e são ignorados na validação.

**Fonte complementar — custo de mídia via Airbyte.**
- Conector **File** lendo `ingestion/airbyte/data/ad_spend.csv` pela URL raw
  pública do GitHub. Não exige conta de anúncios.
- Destino **BigQuery**, dataset `raw_marketing`, carga `Standard`
  (inserções em lote, sem bucket GCS — suficiente para o volume do projeto).
- Sincronização manual, modo `full_refresh_overwrite` (o CSV é pequeno e é
  sempre a versão completa).
- A configuração fica em JSON (`source.json`, `destination.json`,
  `connection.json`) no formato da API pública do Airbyte. Segredos aparecem
  só como `${VARIAVEL}`.
- `ingestion/airbyte/apply.js` (Node.js, sem dependências) mostra o plano por
  padrão e, com `--apply`, cria os recursos pela API.

**Coerência entre as fontes.** As campanhas pagas da amostra GA4 e do CSV de
custo são as mesmas, para que a Fase 6 possa cruzar receita e custo (ROAS).
Testes garantem isso.

## Consequências

- Toda a ingestão pode ser lida, testada e revisada sem credenciais.
- A configuração do Airbyte usa os nomes de campo confirmados na documentação e
  na especificação dos conectores, mas **ainda não foi aplicada** numa
  instância real. Aplicar é um passo do autor.
- O conector File lê a branch `main`: o CSV só fica disponível depois do merge.
- **Questão aberta para a Fase 5:** o dbt precisa de um warehouse para
  executar, mesmo com seeds. O ADR 0003 não resolve como rodar o dbt sem
  BigQuery. A amostra em NDJSON com campos aninhados influencia essa escolha.

## Alternativas consideradas

- **Terraform provider do Airbyte**: padrão de mercado para config-as-code,
  mas é uma ferramenta nova na stack (exigiria outro ADR) para criar só três
  recursos.
- **Conector Google Ads / Meta Ads real**: mais realista, mas exige conta de
  anúncios com dados e credenciais.
- **Amostra GA4 em CSV achatado**: mais simples de carregar como seed, mas
  deixaria de imitar o export real e esconderia o trabalho de desaninhar
  `event_params`, que é parte central de modelar GA4.
- **Carga via GCS Staging**: recomendada pelo Airbyte para volumes grandes;
  exige bucket e chaves HMAC, complexidade sem retorno aqui.
