-- Uma linha por sessão GA4 (user_pseudo_id + ga_session_id).
-- Origem e campanha da sessão = as do primeiro evento (atribuição pela sessão,
-- ADR 0010). Etapas do funil agregadas por sessão; pedidos e receita vêm de
-- int_ga4__orders (já sem compras duplicadas).

with events as (

    select
        event_at,
        event_date,
        event_name,
        user_pseudo_id,
        ga_session_id,
        page_location,
        traffic_source,
        traffic_medium,
        campaign_name,
        device_category,
        {{ dbt.hash(dbt.concat([
            'user_pseudo_id', "'|'", 'cast(ga_session_id as ' ~ dbt.type_string() ~ ')'
        ])) }} as session_key
    from {{ ref('stg_ga4__events') }}

),

ranked as (

    select
        session_key,
        event_at,
        event_date,
        page_location,
        traffic_source,
        traffic_medium,
        campaign_name,
        device_category,
        row_number() over (partition by session_key order by event_at) as event_order
    from events

),

first_event as (

    select
        session_key,
        event_date as session_date,
        event_at as session_start_at,
        page_location as landing_page,
        traffic_source,
        traffic_medium,
        campaign_name,
        device_category
    from ranked
    where event_order = 1

),

session_activity as (

    select
        session_key,
        min(user_pseudo_id) as user_pseudo_id,
        min(ga_session_id) as ga_session_id,
        max(event_at) as session_end_at,
        count(*) as events,
        count(case when event_name = 'page_view' then 1 end) as page_views,
        count(case when event_name = 'view_item' then 1 end) > 0 as has_view_item,
        count(case when event_name = 'add_to_cart' then 1 end) > 0 as has_add_to_cart,
        count(case when event_name = 'begin_checkout' then 1 end) > 0 as has_begin_checkout,
        count(case when event_name = 'purchase' then 1 end) > 0 as has_purchase,
        count(case when event_name = 'sign_up' then 1 end) > 0 as has_sign_up
    from events
    group by session_key

),

session_orders as (

    select
        session_key,
        count(*) as orders,
        sum(revenue) as revenue
    from {{ ref('int_ga4__orders') }}
    group by session_key

)

select
    first_event.session_key,
    session_activity.user_pseudo_id,
    session_activity.ga_session_id,
    first_event.session_date,
    first_event.session_start_at,
    session_activity.session_end_at,
    first_event.landing_page,
    first_event.traffic_source,
    first_event.traffic_medium,
    first_event.campaign_name,
    first_event.device_category,
    session_activity.events,
    session_activity.page_views,
    session_activity.has_view_item,
    session_activity.has_add_to_cart,
    session_activity.has_begin_checkout,
    session_activity.has_purchase,
    session_activity.has_sign_up,
    coalesce(session_orders.orders, 0) as orders,
    coalesce(session_orders.revenue, 0) as revenue
from first_event
inner join session_activity
    on first_event.session_key = session_activity.session_key
left join session_orders
    on first_event.session_key = session_orders.session_key
