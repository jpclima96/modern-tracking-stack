# Roteiro — Building a Modern Tracking Stack #06

Fase 5 — dbt staging. Fatos para guiar o ditado; não é texto para publicar.

## Opções de título

1. Desaninhando o GA4: a camada de staging no dbt
2. Como rodar dbt sem warehouse (e sem credenciais)
3. Staging é onde o dado cru vira dado confiável

## O problema

- O export do GA4 guarda os parâmetros de cada evento numa lista chave/valor
  (`event_params`). Para perguntar "qual a receita das compras?", alguém
  precisa transformar essa lista em colunas.
- O dbt só roda conectado a um banco. O projeto roda sem credenciais (ADR 0003),
  e a promessa antiga ("modelagem sobre seeds") não se sustentava: seeds também
  precisam de banco, e são CSV, que não representa a lista aninhada do GA4.

## O conceito (uma ou duas frases)

- Staging = primeira camada do dbt. Uma linha da fonte vira uma linha do
  modelo, só com limpeza, nomes e tipos. Nada de regra de negócio.
- Target = para onde o dbt aponta. O mesmo projeto pode rodar em bancos
  diferentes.

## O que foi feito

- Dois targets em `dbt/profiles.yml`:
  - `offline` (padrão): DuckDB, banco local num arquivo, sem servidor.
  - `prod`: BigQuery, com credenciais só por variável de ambiente.
- Sem seeds: no target offline, o DuckDB lê direto as amostras da Fase 4 (o
  NDJSON do GA4 e o CSV de custo). Uma cópia de cada dado.
- `dbt/macros/cross_db.sql`: três macros que mudam o SQL conforme o banco
  (`adapter.dispatch`): extrair parâmetro de `event_params`, microssegundos
  para timestamp, texto `YYYYMMDD` para data.
- `stg_ga4__events`: 1 linha por evento, parâmetros do contrato em colunas
  tipadas, `event_key` (hash de usuário + instante + nome).
- `stg_marketing__ad_spend`: 1 linha por dia e campanha, tipada.
- `qa/test/dbt-staging.test.js`: liga a staging ao contrato.
- ADR 0009 (substitui o trecho de seeds do ADR 0003).

## Resultados reais

- `dbt build` offline: `PASS=23 WARN=0 ERROR=0` (2 modelos, 19 testes
  genéricos, 2 testes singulares de contagem fonte = staging).
- Números conferidos contra a amostra crua, calculados dos dois lados:
  - 171 eventos; 70 page_view, 52 view_item, 19 add_to_cart,
    13 begin_checkout, 10 purchase, 7 sign_up;
  - soma de `value`: 4.895,80 (carrinho), 3.407,10 (checkout),
    2.088,00 (compras);
  - custo: 14 linhas, R$ 1.324,38, 2 campanhas.
- Testes Node.js: 19 passando (4 novos).
- Teste de mutação: removendo `num_items` da staging, o teste de cobertura
  falhou apontando exatamente `num_items`.
- Target `prod`: só `dbt parse` foi verificado. O SQL do BigQuery nas macros
  nunca rodou num BigQuery real.

## Decisões e trade-offs

- DuckDB em vez de "só compilar": os testes rodam de verdade; custo: o SQL
  precisa funcionar em dois bancos (macros).
- DuckDB em vez de BigQuery Sandbox: sem credencial; custo: o prod não é
  testado.
- Fontes lendo arquivos em vez de seeds: uma cópia do dado, formato fiel ao
  export; custo: depende de um recurso do adaptador DuckDB
  (`external_location`).
- SQL escrito à mão + teste de cobertura, em vez de gerar colunas a partir do
  contrato: SQL legível; o teste garante que nada do contrato fica de fora.
- dbt Core 1.12.8 em vez da dbt v2 (Fusion): a documentação consultada não
  confirmou suporte ao DuckDB na v2.

## Problemas encontrados

- DuckDB 2.0 descontinuou a sintaxe `p -> ...` de função anônima; a primeira
  execução falhou. Trocado por `lambda p: ...`.
- `dbt.type_float()` no DuckDB cria FLOAT de 4 bytes (19,99 vira
  19,989999…). Ativado `duckdb_float_as_double` para alinhar com o FLOAT64 do
  BigQuery.
- O dbt tentou enviar estatísticas anônimas de uso, e a rede do ambiente
  bloqueou. Desligado no projeto.
- O primeiro teste de cobertura falhou por erro no próprio teste: não
  reconhecia colunas sem alias. Corrigido no teste, não no modelo.
- Tentativa de compilar o target prod com uma credencial falsa: o dbt exige
  autenticação real mesmo para compilar. Desistência registrada no ADR 0009.

## Próxima edição

- Fase 6 — intermediate e marts: sessões, funil de conversão e ROAS por
  campanha, juntando GA4 e custo.

## Perguntas para guiar o ditado

1. Como você explicaria `event_params` e por que ele precisa ser desaninhado?
2. Por que staging não deve ter regra de negócio?
3. Rodar em DuckDB offline e em BigQuery no prod: o que isso ganha e que risco
   assume?
4. Qual dos problemas encontrados te ensinou mais?
5. O que você aprendeu nesta fase?

## Sugestões visuais

- Capa: uma lista de etiquetas chave/valor sendo "aberta" numa tabela de
  colunas.
- Diagrama: `ingestion/ (NDJSON + CSV)` → `dbt target offline (DuckDB)` e
  `BigQuery` → `dbt target prod`, os dois apontando para os mesmos modelos
  `stg_ga4__events` e `stg_marketing__ad_spend`.
