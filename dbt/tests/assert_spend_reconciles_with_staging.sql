-- Todo custo da staging chega ao mart de campanhas, sem perda nem duplicação.
with staging as (
    select sum(spend) as spend from {{ ref('stg_marketing__ad_spend') }}
),

mart as (
    select sum(spend) as spend from {{ ref('fct_campaign_performance_daily') }}
)

select
    staging.spend as staging_spend,
    mart.spend as mart_spend
from staging
cross join mart
where abs(staging.spend - mart.spend) > 0.005
