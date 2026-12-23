-- Uma linha por evento do export GA4, com os parâmetros do contrato
-- (tracking-plan/events.yaml) desaninhados de event_params em colunas tipadas.

with source as (

    select
        event_date,
        event_timestamp,
        event_name,
        event_params,
        user_pseudo_id,
        device,
        geo,
        collected_traffic_source,
        platform
    from {{ source('ga4', 'events') }}

),

renamed as (

    select
        -- GA4 não tem id de evento; usuário + instante + nome identificam um evento.
        {{ dbt.hash(dbt.concat([
            'user_pseudo_id', "'|'",
            'cast(event_timestamp as ' ~ dbt.type_string() ~ ')', "'|'",
            'event_name'
        ])) }} as event_key,
        {{ parse_yyyymmdd('event_date') }} as event_date,
        {{ micros_to_timestamp('event_timestamp') }} as event_at,
        event_name,
        user_pseudo_id,

        -- parâmetros automáticos do GA4 (fora do contrato)
        {{ ga4_param('ga_session_id', 'int') }} as ga_session_id,
        {{ ga4_param('ga_session_number', 'int') }} as ga_session_number,

        -- parâmetros do contrato
        {{ ga4_param('page_location', 'string') }} as page_location,
        {{ ga4_param('page_title', 'string') }} as page_title,
        {{ ga4_param('item_id', 'string') }} as item_id,
        {{ ga4_param('item_name', 'string') }} as item_name,
        {{ ga4_param('price', 'number') }} as price,
        {{ ga4_param('quantity', 'int') }} as quantity,
        {{ ga4_param('value', 'number') }} as value,
        {{ ga4_param('currency', 'string') }} as currency,
        {{ ga4_param('num_items', 'int') }} as num_items,
        {{ ga4_param('transaction_id', 'string') }} as transaction_id,
        {{ ga4_param('method', 'string') }} as signup_method,

        -- origem do tráfego e contexto
        collected_traffic_source.manual_source as traffic_source,
        collected_traffic_source.manual_medium as traffic_medium,
        collected_traffic_source.manual_campaign_name as campaign_name,
        device.category as device_category,
        geo.country as country,
        platform

    from source

)

select * from renamed
