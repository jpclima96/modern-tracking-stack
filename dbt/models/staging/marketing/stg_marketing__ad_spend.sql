-- Uma linha por dia e campanha paga, com tipos explícitos.

with source as (

    select
        date,
        platform,
        campaign_name,
        impressions,
        clicks,
        spend,
        currency
    from {{ source('marketing', 'ad_spend') }}

),

renamed as (

    select
        {{ dbt.hash(dbt.concat([
            'cast(date as ' ~ dbt.type_string() ~ ')', "'|'", 'campaign_name'
        ])) }} as ad_spend_key,
        cast(date as date) as spend_date,
        platform,
        campaign_name,
        cast(impressions as {{ dbt.type_int() }}) as impressions,
        cast(clicks as {{ dbt.type_int() }}) as clicks,
        cast(spend as {{ dbt.type_numeric() }}) as spend,
        currency

    from source

)

select * from renamed
