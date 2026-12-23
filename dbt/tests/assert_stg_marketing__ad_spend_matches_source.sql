-- Staging é 1:1 com a fonte. Retorna uma linha (falha) se as contagens diferirem.
select
    (select count(*) from {{ source('marketing', 'ad_spend') }}) as source_rows,
    (select count(*) from {{ ref('stg_marketing__ad_spend') }}) as staging_rows
where (select count(*) from {{ source('marketing', 'ad_spend') }})
   != (select count(*) from {{ ref('stg_marketing__ad_spend') }})
