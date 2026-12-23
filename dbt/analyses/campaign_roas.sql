-- Exemplo de consumo do mart: desempenho total por campanha, com as taxas
-- calculadas como soma/soma (docs/metrics/metrics.md).
-- Rodar: dbt show --select campaign_roas

select
    campaign_name,
    sum(spend) as spend,
    sum(clicks) as clicks,
    sum(sessions) as sessions,
    sum(orders) as orders,
    sum(revenue) as revenue,
    round(sum(clicks) * 1.0 / nullif(sum(impressions), 0), 4) as ctr,
    round(sum(spend) / nullif(sum(clicks), 0), 2) as cpc,
    round(sum(spend) / nullif(sum(orders), 0), 2) as cpa,
    round(sum(revenue) / nullif(sum(spend), 0), 2) as roas
from {{ ref('fct_campaign_performance_daily') }}
group by campaign_name
order by campaign_name
