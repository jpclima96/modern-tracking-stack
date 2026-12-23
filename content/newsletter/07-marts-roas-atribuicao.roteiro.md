# Roteiro — Building a Modern Tracking Stack #07

Fase 6 — dbt marts e métricas. Fatos para guiar o ditado; não é texto para
publicar.

## Opções de título

1. ROAS é uma escolha de medição, não um número que cai do céu
2. Onde o dado do site encontra o dado de mídia
3. Marts, métricas e a pergunta que todo time de marketing faz

## O problema

- "Quanto essa campanha trouxe por real investido?" exige juntar duas fontes:
  comportamento no site (GA4) e custo de mídia (Airbyte).
- Para responder, alguém precisa decidir: o que é uma sessão, o que é um
  pedido, e a qual campanha um pedido pertence (atribuição).
- Sem um dicionário, cada pessoa calcula a mesma métrica de um jeito.

## O conceito (uma ou duas frases)

- Intermediate = lógica reutilizável (sessões, pedidos). Marts = tabelas
  prontas para consumo.
- Atribuição = regra que decide qual campanha leva o crédito por um pedido.
- Taxa soma/soma: soma o numerador e o denominador antes de dividir; média de
  taxas diárias distorce o resultado.

## O que foi feito

- `int_ga4__orders`: 1 linha por transação, sem compra duplicada.
- `int_ga4__sessions`: 1 linha por sessão (`user_pseudo_id` + `ga_session_id`),
  campanha = a do primeiro evento, etapas do funil, pedidos e receita.
- Marts: `fct_sessions`, `fct_orders`, `fct_campaign_performance_daily`
  (dia × campanha, só colunas somáveis).
- `analyses/campaign_roas.sql`: exemplo de consumo (ROAS, CPA, CTR, CPC).
- `docs/metrics/metrics.md`: 12 métricas com fórmula, grão, mart e colunas.
- ADR 0010: atribuição pela sessão.

## Resultados reais

- `dbt build`: `PASS=64 WARN=0 ERROR=0` (7 modelos, 51 testes genéricos,
  5 singulares, 1 unitário).
- Funil: 70 sessões → 19 com carrinho → 13 com checkout → 10 com compra
  (conversão 14,3%). Receita R$ 2.088,00; ticket médio R$ 208,80.
- Campanhas (amostra sintética):
  - bf_remarketing: custo R$ 559,76, 3 pedidos, receita R$ 429,50, CPA
    R$ 186,59, ROAS 0,77;
  - bf_search_brand: custo R$ 764,62, 2 pedidos, receita R$ 729,50, CPA
    R$ 382,31, ROAS 0,95.
- Todos os números conferidos contra um cálculo independente em Node.js
  direto dos arquivos crus: bateram exatamente.
- Testes de reconciliação: pedidos = transações distintas; a mesma receita
  nos três marts; todo custo da staging no mart de campanhas.
- Teste unitário do dbt: uma compra registrada duas vezes vira um pedido. Ao
  remover a deduplicação de propósito, o teste falhou mostrando a `T-1`
  duplicada.
- Teste do dicionário: ao trocar uma coluna por uma inexistente, o teste
  apontou `CPA: fct_campaign_performance_daily.pedidos`.

## Decisões e trade-offs

- Atribuição pela sessão em vez de primeiro toque, último clique não direto
  ou data-driven: simples e testável; não dá crédito a campanhas de sessões
  anteriores. O ROAS do projeto pode diferir do GA4 e das plataformas de
  anúncio.
- Dicionário em Markdown + teste em vez de dbt Semantic Layer (MetricFlow):
  sem ferramenta nova; custo: as fórmulas não são executáveis por uma camada
  semântica.
- Mart de campanhas só com colunas somáveis: força o cálculo soma/soma das
  taxas.
- Deduplicação num modelo intermediate único: sessões, pedidos e campanhas
  usam a mesma regra.

## Problemas encontrados

- Primeira versão: a receita da sessão somava os `purchase` crus, enquanto
  `fct_orders` removia duplicatas. A amostra não tem duplicatas, então nenhum
  teste falhou; a inconsistência foi achada na revisão do SQL. Corrigido com
  `int_ga4__orders` como fonte única, e um teste unitário cobre o caso.
- As duas campanhas ficaram com ROAS abaixo de 1 na amostra. É dado
  sintético: o número ilustra o cálculo, não uma conclusão de negócio.

## Próxima edição

- Fase 7 — Data Quality avançada: freshness, regras entre eventos e o que
  acontece quando o dado chega errado.

## Perguntas para guiar o ditado

1. Por que atribuição é uma escolha, e não um fato?
2. Como você explicaria a diferença entre média de taxas e soma/soma?
3. O que um teste de reconciliação protege que um `not_null` não protege?
4. Por que o bug da receita não foi pego pelos testes, e o que isso ensina?
5. O que você aprendeu nesta fase?

## Sugestões visuais

- Capa: duas colunas (site e mídia) se encontrando numa tabela, com "ROAS =
  receita ÷ custo" no ponto de encontro.
- Diagrama: `stg_ga4__events → int_ga4__orders / int_ga4__sessions →
  fct_sessions, fct_orders, fct_campaign_performance_daily ←
  stg_marketing__ad_spend`, com o dicionário de métricas ao lado.
