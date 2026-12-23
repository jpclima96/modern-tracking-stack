-- ERRO: há dia sem nenhum evento entre o primeiro e o último dia. Indica export
-- do GA4 que falhou num dia, ou coleta parada. Métricas diárias ficariam erradas.
with days as (
    select
        min(event_date) as first_day,
        max(event_date) as last_day,
        count(distinct event_date) as days_with_events
    from {{ ref('stg_ga4__events') }}
)

select
    first_day,
    last_day,
    days_with_events,
    {{ dbt.datediff('first_day', 'last_day', 'day') }} + 1 as expected_days
from days
where days_with_events < {{ dbt.datediff('first_day', 'last_day', 'day') }} + 1
