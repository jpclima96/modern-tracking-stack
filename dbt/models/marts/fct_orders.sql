-- Pedidos prontos para consumo. A campanha do pedido é a da sessão em que ele
-- aconteceu (atribuição pela sessão, ADR 0010).

select
    orders.transaction_id,
    orders.ordered_at,
    orders.order_date,
    orders.session_key,
    orders.user_pseudo_id,
    orders.revenue,
    orders.currency,
    orders.num_items,
    sessions.traffic_source,
    sessions.traffic_medium,
    sessions.campaign_name
from {{ ref('int_ga4__orders') }} as orders
left join {{ ref('int_ga4__sessions') }} as sessions
    on orders.session_key = sessions.session_key
