-- A mesma receita nos três marts: pedidos = sessões, e campanhas = sessões
-- com campanha. Tolerância de meio centavo para arredondamento de ponto flutuante.
with orders as (
    select sum(revenue) as revenue from {{ ref('fct_orders') }}
),

sessions as (
    select
        sum(revenue) as revenue,
        sum(case when campaign_name is not null then revenue else 0 end) as paid_revenue
    from {{ ref('fct_sessions') }}
),

campaigns as (
    select sum(revenue) as revenue from {{ ref('fct_campaign_performance_daily') }}
)

select
    orders.revenue as orders_revenue,
    sessions.revenue as sessions_revenue,
    sessions.paid_revenue as sessions_paid_revenue,
    campaigns.revenue as campaigns_revenue
from orders
cross join sessions
cross join campaigns
where abs(orders.revenue - sessions.revenue) > 0.005
   or abs(sessions.paid_revenue - campaigns.revenue) > 0.005
