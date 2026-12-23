// Liga a staging do dbt (Fase 5) ao contrato de tracking (Fase 1).
// O SQL é escrito à mão (decisão da Fase 5); estes testes falham se ele
// esquecer algum parâmetro ou evento do contrato.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const ROOT = path.resolve(__dirname, "..", "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const contract = yaml.load(read("tracking-plan/events.yaml"));
const sql = read("dbt/models/staging/ga4/stg_ga4__events.sql");
const modelYml = yaml.load(read("dbt/models/staging/ga4/_ga4__models.yml"));
const model = modelYml.models.find((m) => m.name === "stg_ga4__events");
const documented = new Set(model.columns.map((c) => c.name));

// ga4_param('item_id', 'string') }} as item_id  →  { item_id: 'item_id' }
const extracted = {};
for (const m of sql.matchAll(/ga4_param\('([a-z_]+)',\s*'[a-z]+'\)\s*\}\}\s+as\s+([a-z_]+)/g)) {
  extracted[m[1]] = m[2];
}
// Colunas do CTE final "renamed": "<expr> as <alias>" ou a coluna sem alias.
const renamed = sql.slice(sql.indexOf("renamed as ("));
const aliases = new Set([
  ...[...renamed.matchAll(/\bas\s+([a-z_]+)\s*,?\s*$/gm)].map((m) => m[1]),
  ...[...renamed.matchAll(/^\s+([a-z_]+),?\s*$/gm)].map((m) => m[1]),
]);

const contractParams = new Set(
  Object.values(contract.events).flatMap((e) => Object.keys(e.parameters || {}))
);

test("todo parâmetro do contrato é extraído de event_params na staging", () => {
  const missing = [...contractParams].filter((p) => !(p in extracted));
  assert.deepEqual(missing, [], `parâmetros sem coluna em stg_ga4__events: ${missing}`);
});

test("toda coluna extraída está documentada no .yml do modelo", () => {
  const undocumented = Object.values(extracted).filter((c) => !documented.has(c));
  assert.deepEqual(undocumented, []);
});

test("toda coluna documentada existe no SQL", () => {
  const ghost = [...documented].filter((c) => !aliases.has(c));
  assert.deepEqual(ghost, [], `colunas no .yml que o SQL não produz: ${ghost}`);
});

test("accepted_values de event_name é exatamente a lista de eventos do contrato", () => {
  const col = model.columns.find((c) => c.name === "event_name");
  const accepted = col.data_tests.find((t) => t.accepted_values).accepted_values.arguments.values;
  assert.deepEqual([...accepted].sort(), Object.keys(contract.events).sort());
});
