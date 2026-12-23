-- Todo transaction_id distinto da staging vira exatamente um pedido.
-- Retorna uma linha (falha) se as contagens diferirem.
with staging as (
    select count(distinct transaction_id) as transactions
    from {{ ref('stg_ga4__events') }}
    where event_name = 'purchase'
),

orders as (
    select count(*) as orders
    from {{ ref('fct_orders') }}
)

select
    staging.transactions,
    orders.orders
from staging
cross join orders
where staging.transactions != orders.orders
