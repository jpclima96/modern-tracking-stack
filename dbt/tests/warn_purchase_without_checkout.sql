-- AVISO: sessão com compra e sem begin_checkout. O funil não fecha: pode ser
-- a tag de begin_checkout falhando ou uma jornada de compra que pula etapas.
{{ config(severity='warn') }}

select
    session_key,
    session_date,
    campaign_name
from {{ ref('fct_sessions') }}
where has_purchase
  and not has_begin_checkout
