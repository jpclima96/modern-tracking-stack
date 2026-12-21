# Tracking Plan — Contrato de coleta

Este diretório é a **fonte de verdade da coleta** (ver
[ADR 0002](../docs/decisions/0002-tracking-contract-first.md)). Nenhum evento
existe no projeto sem estar declarado aqui.

## Arquivos

| Arquivo | Papel | Editar? |
|---------|-------|---------|
| `events.yaml` | Contrato: eventos, parâmetros, tipos, obrigatoriedade | **Sim** — fonte de verdade |
| `schema.json` | JSON Schema derivado, usado para validar eventos | **Não** — é gerado |

## Como funciona

`schema.json` é **gerado** a partir de `events.yaml` pelo script Node.js em
`qa/generate-schema.js`. O YAML é a única fonte de verdade; o schema é um
artefato derivado (evita divergência entre os dois).

```bash
cd qa
npm install            # primeira vez
npm run generate-schema # regenera tracking-plan/schema.json
npm run check          # falha se o schema estiver desatualizado (usado no CI)
```

Sempre que alterar `events.yaml`, rode `npm run generate-schema` e comite os dois
arquivos juntos.

## Convenções do contrato

- Eventos e parâmetros em `snake_case`, orientados a ação (`add_to_cart`).
- Tipos válidos por parâmetro: `string`, `integer`, `number`, `boolean`.
- `required: true` marca parâmetro obrigatório.
- **Sem PII** — nada de e-mail, nome ou telefone em claro.
- Valores monetários usam moeda ISO-4217 no parâmetro `currency` (ex. BRL).

## Regras de qualidade (opcionais por parâmetro)

Além de tipo e obrigatoriedade, um parâmetro pode declarar regras que o
`schema.json` passa a exigir (ver [ADR 0005](../docs/decisions/0005-regras-de-qualidade-no-contrato.md)):

| Regra | Vale para | Uso atual |
|-------|-----------|-----------|
| `pattern` | `string` | `currency` deve ter 3 letras maiúsculas (`^[A-Z]{3}$`) |
| `minimum` | `integer`, `number` | `price`/`value` ≥ 0; `quantity`/`num_items` ≥ 1 |

O gerador recusa regras incoerentes (ex.: `minimum` em `string`).

## Formato de um evento capturado

O `schema.json` valida um evento no formato:

```json
{ "event": "add_to_cart", "params": { "item_id": "SKU1", "quantity": 2, "value": 59.8, "currency": "BRL" } }
```

- `event` deve ser um dos eventos declarados no contrato.
- `params` deve conter todos os parâmetros obrigatórios daquele evento, com os
  tipos corretos, e nenhum parâmetro fora do contrato (`additionalProperties: false`).

Eventos capturados são validados contra este schema por `qa/validate-events.js`
(Fase 3) — ver [`qa/README.md`](../qa/README.md).
