-- Uma linha por transação. O GA4 pode registrar o mesmo purchase mais de uma
-- vez (ex.: recarga da página de confirmação): fica o primeiro por
-- transaction_id. Fonte única de pedidos e receita para os marts.

with purchases as (

    select
        transaction_id,
        event_at,
        event_date,
        user_pseudo_id,
        value,
        currency,
        num_items,
        {{ dbt.hash(dbt.concat([
            'user_pseudo_id', "'|'", 'cast(ga_session_id as ' ~ dbt.type_string() ~ ')'
        ])) }} as session_key,
        row_number() over (partition by transaction_id order by event_at) as occurrence
    from {{ ref('stg_ga4__events') }}
    where event_name = 'purchase'

)

select
    transaction_id,
    event_at as ordered_at,
    event_date as order_date,
    session_key,
    user_pseudo_id,
    value as revenue,
    currency,
    num_items
from purchases
where occurrence = 1
