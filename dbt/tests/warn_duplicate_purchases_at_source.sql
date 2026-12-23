-- AVISO: o mesmo transaction_id chegou mais de uma vez do GA4. Os marts já
-- deduplicam (int_ga4__orders); o aviso é para o time de tracking investigar
-- a origem (ex.: página de confirmação que dispara purchase a cada recarga).
{{ config(severity='warn') }}

select
    transaction_id,
    count(*) as occurrences
from {{ ref('stg_ga4__events') }}
where event_name = 'purchase'
group by transaction_id
having count(*) > 1
