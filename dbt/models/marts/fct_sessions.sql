-- Sessões prontas para consumo: uma linha por sessão, com origem e funil.

select
    session_key,
    user_pseudo_id,
    session_date,
    session_start_at,
    session_end_at,
    landing_page,
    traffic_source,
    traffic_medium,
    campaign_name,
    campaign_name is not null as is_paid_campaign,
    device_category,
    events,
    page_views,
    has_view_item,
    has_add_to_cart,
    has_begin_checkout,
    has_purchase,
    has_sign_up,
    orders,
    revenue
from {{ ref('int_ga4__sessions') }}
