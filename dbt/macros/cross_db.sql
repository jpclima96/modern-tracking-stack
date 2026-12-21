{#-
  Macros de compatibilidade BigQuery (prod) × DuckDB (offline) — ADR 0009.
  Cada macro despacha pelo adaptador ativo: default__ = BigQuery,
  duckdb__ = DuckDB. Os modelos chamam só a versão genérica.
-#}

{#- Extrai um parâmetro de event_params (lista chave/valor do export GA4).
    value_type: 'string' | 'int' | 'number'. 'number' aceita int_value também,
    porque o GA4 grava 100.0 como int_value e 59.9 como double_value. -#}
{% macro ga4_param(key, value_type) %}
  {{ return(adapter.dispatch('ga4_param')(key, value_type)) }}
{% endmacro %}

{% macro default__ga4_param(key, value_type) %}
  {%- if value_type == 'number' -%}
    (select coalesce(p.value.double_value, cast(p.value.int_value as {{ dbt.type_float() }}))
     from unnest(event_params) as p where p.key = '{{ key }}')
  {%- elif value_type == 'int' -%}
    (select p.value.int_value from unnest(event_params) as p where p.key = '{{ key }}')
  {%- else -%}
    (select p.value.string_value from unnest(event_params) as p where p.key = '{{ key }}')
  {%- endif -%}
{% endmacro %}

{% macro duckdb__ga4_param(key, value_type) %}
  {%- set param = "list_filter(event_params, lambda p: p.key = '" ~ key ~ "')[1].value" -%}
  {%- if value_type == 'number' -%}
    coalesce({{ param }}.double_value, cast({{ param }}.int_value as {{ dbt.type_float() }}))
  {%- elif value_type == 'int' -%}
    {{ param }}.int_value
  {%- else -%}
    {{ param }}.string_value
  {%- endif -%}
{% endmacro %}

{#- event_timestamp do GA4 está em microssegundos desde 1970 (UTC). -#}
{% macro micros_to_timestamp(column) %}
  {{ return(adapter.dispatch('micros_to_timestamp')(column)) }}
{% endmacro %}

{% macro default__micros_to_timestamp(column) %}timestamp_micros({{ column }}){% endmacro %}

{% macro duckdb__micros_to_timestamp(column) %}make_timestamp({{ column }}){% endmacro %}

{#- event_date do GA4 é texto no formato YYYYMMDD. -#}
{% macro parse_yyyymmdd(column) %}
  {{ return(adapter.dispatch('parse_yyyymmdd')(column)) }}
{% endmacro %}

{% macro default__parse_yyyymmdd(column) %}parse_date('%Y%m%d', {{ column }}){% endmacro %}

{% macro duckdb__parse_yyyymmdd(column) %}cast(strptime({{ column }}, '%Y%m%d') as date){% endmacro %}
