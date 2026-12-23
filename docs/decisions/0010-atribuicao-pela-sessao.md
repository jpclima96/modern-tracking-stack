# ADR 0010 — Atribuição pela sessão

- **Status:** Aceito
- **Data:** 2026-12-23

## Contexto

Para calcular ROAS e CPA por campanha (Fase 6), cada pedido precisa ser
atribuído a uma campanha. Atribuição é uma escolha de medição, não um fato do
dado: modelos diferentes dão resultados diferentes para os mesmos eventos.

No export do GA4, a origem do tráfego vem por evento
(`collected_traffic_source`). O projeto precisa de uma regra explícita e
reproduzível para levar isso ao nível da sessão e do pedido.

## Decisão

**Atribuição pela sessão:**

- A origem, a mídia e a campanha de uma sessão são as do **primeiro evento**
  da sessão (`int_ga4__sessions`).
- Um pedido conta para a campanha da **sessão em que aconteceu**
  (`fct_orders`, `fct_campaign_performance_daily`).
- Sessão = `user_pseudo_id` + `ga_session_id`, como no GA4.
- Sessões sem campanha (orgânico, direto) entram no funil, mas não no mart de
  campanhas.

## Consequências

- Regra simples de explicar e de testar, próxima do relatório de aquisição de
  tráfego do GA4.
- Não dá crédito a campanhas que trouxeram o usuário em uma sessão anterior.
  Na amostra, cada usuário tem uma sessão só, então primeiro toque e sessão
  dariam o mesmo resultado; com dados reais, não.
- O ROAS do projeto pode diferir do ROAS exibido no GA4 ou nas plataformas de
  anúncio, que usam outros modelos e janelas de atribuição. O dicionário de
  métricas registra isso.

## Alternativas consideradas

- **Primeiro toque do usuário**: valoriza aquisição, mas exige histórico do
  usuário e só se diferencia com várias sessões por usuário.
- **Último clique não direto**: comum em ferramentas de analytics, mas exige
  janela de lookback e regras para tráfego direto; complexidade sem ganho na
  amostra.
- **Data-driven do GA4**: modelo proprietário, não reproduzível no warehouse.
