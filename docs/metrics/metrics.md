# Dicionário de métricas

Definição oficial de cada métrica do projeto: fórmula, grão, de onde sai e
ressalvas. Os números vêm dos marts do dbt (`dbt/models/marts/`). Ligação com
as perguntas de negócio: [Measurement Plan](./measurement-plan.md).

Um teste (`qa/test/metrics.test.js`) garante que toda coluna citada na tabela
abaixo existe no mart indicado.

## Regras gerais

- **Taxas são soma/soma.** Para agregar dias ou campanhas, some numerador e
  denominador e divida no final. Nunca tire média de taxas diárias.
- **Atribuição pela sessão** ([ADR 0010](../decisions/0010-atribuicao-pela-sessao.md)):
  um pedido conta para a campanha da sessão em que aconteceu; a campanha da
  sessão é a do seu primeiro evento.
- **Pedido** = transação sem duplicata (o primeiro `purchase` de cada
  `transaction_id`).
- **Moeda:** todos os valores estão em BRL; não há conversão de moeda.

## Métricas

| Métrica | Fórmula | Grão do mart | Mart | Colunas |
|---------|---------|--------------|------|---------|
| Sessões | contagem de sessões | sessão | `fct_sessions` | `session_key` |
| Taxa de add-to-cart | sessões com add_to_cart ÷ sessões | sessão | `fct_sessions` | `has_add_to_cart`, `session_key` |
| Taxa de checkout | sessões com begin_checkout ÷ sessões | sessão | `fct_sessions` | `has_begin_checkout`, `session_key` |
| Taxa de conversão | sessões com purchase ÷ sessões | sessão | `fct_sessions` | `has_purchase`, `session_key` |
| Pedidos | contagem de transações | pedido | `fct_orders` | `transaction_id` |
| Receita | soma da receita dos pedidos | pedido | `fct_orders` | `revenue` |
| Ticket médio | receita ÷ pedidos | pedido | `fct_orders` | `revenue`, `transaction_id` |
| Custo de mídia | soma do custo | dia × campanha | `fct_campaign_performance_daily` | `spend` |
| CTR | cliques ÷ impressões | dia × campanha | `fct_campaign_performance_daily` | `clicks`, `impressions` |
| CPC | custo ÷ cliques | dia × campanha | `fct_campaign_performance_daily` | `spend`, `clicks` |
| CPA | custo ÷ pedidos | dia × campanha | `fct_campaign_performance_daily` | `spend`, `orders` |
| ROAS | receita ÷ custo | dia × campanha | `fct_campaign_performance_daily` | `revenue`, `spend` |

## Valores na amostra offline

Calculados com `dbt build` sobre a amostra da Fase 4 e conferidos contra um
cálculo independente em Node.js direto dos arquivos crus.

**Funil (todas as origens):** 70 sessões → 19 com add-to-cart (27,1%) → 13 com
checkout (18,6%) → 10 com compra (taxa de conversão 14,3%). 10 pedidos,
receita R$ 2.088,00, ticket médio R$ 208,80.

**Campanhas pagas** (`dbt show --select campaign_roas`):

| Campanha | Custo | Sessões | Pedidos | Receita | CTR | CPC | CPA | ROAS |
|----------|-------|---------|---------|---------|-----|-----|-----|------|
| bf_remarketing | R$ 559,76 | 16 | 3 | R$ 429,50 | 2,05% | R$ 1,26 | R$ 186,59 | 0,77 |
| bf_search_brand | R$ 764,62 | 28 | 2 | R$ 729,50 | 1,91% | R$ 1,60 | R$ 382,31 | 0,95 |

## Ressalvas

- **Dados sintéticos e pequenos.** São 5 pedidos vindos de campanhas pagas: os
  números ilustram o cálculo, não dizem nada estatisticamente.
- **ROAS na receita, não no lucro.** Não considera margem, frete nem
  devoluções.
- **A atribuição é uma escolha.** Outro modelo (primeiro toque, data-driven do
  GA4) daria outro ROAS para os mesmos dados.
- **Sessões sem campanha** (orgânico e direto) entram no funil, mas não no
  mart de campanhas.
