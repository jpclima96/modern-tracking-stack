-- AVISO: campanha que aparece nas sessões do GA4 e não existe no custo de mídia.
-- Causa comum: erro de digitação na UTM ou campanha que o Airbyte não carregou.
-- O ROAS dessa campanha fica sem custo (e a campanha certa, sem a receita).
{{ config(severity='warn') }}

with site_campaigns as (
    select distinct campaign_name
    from {{ ref('fct_sessions') }}
    where campaign_name is not null
),

spend_campaigns as (
    select distinct campaign_name
    from {{ ref('stg_marketing__ad_spend') }}
)

select
    site_campaigns.campaign_name
from site_campaigns
left join spend_campaigns
    on site_campaigns.campaign_name = spend_campaigns.campaign_name
where spend_campaigns.campaign_name is null
