-- Dia × campanha paga: custo (Airbyte) e resultado no site (GA4) lado a lado.
-- Só colunas somáveis; taxas (CTR, CPA, ROAS...) são calculadas como soma/soma
-- na hora de agregar (docs/metrics/metrics.md), nunca média de taxas diárias.

with spend as (

    select
        spend_date,
        campaign_name,
        platform,
        impressions,
        clicks,
        spend,
        currency
    from {{ ref('stg_marketing__ad_spend') }}

),

site as (

    select
        session_date,
        campaign_name,
        count(*) as sessions,
        count(case when has_add_to_cart then 1 end) as sessions_with_add_to_cart,
        count(case when has_purchase then 1 end) as sessions_with_purchase,
        sum(orders) as orders,
        sum(revenue) as revenue
    from {{ ref('int_ga4__sessions') }}
    where campaign_name is not null
    group by session_date, campaign_name

)

select
    {{ dbt.hash(dbt.concat([
        'cast(coalesce(spend.spend_date, site.session_date) as ' ~ dbt.type_string() ~ ')',
        "'|'",
        'coalesce(spend.campaign_name, site.campaign_name)'
    ])) }} as campaign_day_key,
    coalesce(spend.spend_date, site.session_date) as performance_date,
    coalesce(spend.campaign_name, site.campaign_name) as campaign_name,
    spend.platform,
    coalesce(spend.impressions, 0) as impressions,
    coalesce(spend.clicks, 0) as clicks,
    coalesce(spend.spend, 0) as spend,
    coalesce(site.sessions, 0) as sessions,
    coalesce(site.sessions_with_add_to_cart, 0) as sessions_with_add_to_cart,
    coalesce(site.sessions_with_purchase, 0) as sessions_with_purchase,
    coalesce(site.orders, 0) as orders,
    coalesce(site.revenue, 0) as revenue,
    coalesce(spend.currency, 'BRL') as currency
from spend
full outer join site
    on spend.spend_date = site.session_date
    and spend.campaign_name = site.campaign_name
