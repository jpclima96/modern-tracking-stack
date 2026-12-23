-- ERRO: o último evento é mais velho que freshness_max_hours em relação à data
-- de referência. Em prod a referência é agora; offline é o dia seguinte à
-- amostra (var offline_as_of). Pode ser forçada com --vars '{as_of: "..."}'.
{% set as_of = var('as_of', var('offline_as_of') if target.name == 'offline' else none) %}
{% set reference = "cast('" ~ as_of ~ "' as timestamp)" if as_of else dbt.current_timestamp() %}

with latest as (
    select max(event_at) as last_event_at
    from {{ ref('stg_ga4__events') }}
)

select
    last_event_at,
    {{ dbt.datediff('last_event_at', reference, 'hour') }} as hours_since_last_event
from latest
where {{ dbt.datediff('last_event_at', reference, 'hour') }} > {{ var('freshness_max_hours') }}
