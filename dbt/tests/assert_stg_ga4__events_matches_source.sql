-- Staging é 1:1 com a fonte: nenhum evento pode sumir ou duplicar.
-- Retorna uma linha (falha) se as contagens diferirem.
select
    (select count(*) from {{ source('ga4', 'events') }}) as source_rows,
    (select count(*) from {{ ref('stg_ga4__events') }}) as staging_rows
where (select count(*) from {{ source('ga4', 'events') }})
   != (select count(*) from {{ ref('stg_ga4__events') }})
