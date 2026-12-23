{#-
  Teste genérico reutilizável: falha (ou avisa, conforme a severidade) para
  cada linha com a coluna fora de [min_value, max_value]. Nulos são ignorados.
  Uso no .yml:
    - accepted_range:
        arguments: {min_value: 0, max_value: 10000}
-#}
{% test accepted_range(model, column_name, min_value=none, max_value=none) %}

select
    {{ column_name }}
from {{ model }}
where {{ column_name }} is not null
  and (
      {%- if min_value is not none %} {{ column_name }} < {{ min_value }} {% endif -%}
      {%- if min_value is not none and max_value is not none %} or {% endif -%}
      {%- if max_value is not none %} {{ column_name }} > {{ max_value }} {% endif -%}
  )

{% endtest %}
