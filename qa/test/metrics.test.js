// Garante que o dicionário de métricas (docs/metrics/metrics.md) aponta para
// colunas que existem de verdade nos marts do dbt (Fase 6).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const ROOT = path.resolve(__dirname, "..", "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const marts = yaml.load(read("dbt/models/marts/_marts__models.yml")).models;
const columnsByMart = Object.fromEntries(
  marts.map((m) => [m.name, new Set(m.columns.map((c) => c.name))])
);

// Linhas da tabela "## Métricas": | nome | fórmula | grão | `mart` | `col`, `col` |
const section = read("docs/metrics/metrics.md").split("## Métricas")[1].split("\n## ")[0];
const metrics = section
  .split("\n")
  .filter((l) => l.startsWith("| ") && !l.startsWith("| Métrica") && !l.startsWith("|--"))
  .map((l) => {
    const cells = l.split("|").map((c) => c.trim());
    const ticks = (s) => [...s.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]);
    return { name: cells[1], mart: ticks(cells[4])[0], columns: ticks(cells[5]) };
  });

test("o dicionário define métricas", () => {
  assert.ok(metrics.length >= 10, `só ${metrics.length} métricas lidas`);
});

test("toda métrica aponta para um mart que existe", () => {
  const missing = metrics.filter((m) => !columnsByMart[m.mart]).map((m) => `${m.name} → ${m.mart}`);
  assert.deepEqual(missing, []);
});

test("toda coluna citada existe no mart indicado", () => {
  const missing = metrics.flatMap((m) =>
    m.columns.filter((c) => !columnsByMart[m.mart]?.has(c)).map((c) => `${m.name}: ${m.mart}.${c}`)
  );
  assert.deepEqual(missing, []);
});
