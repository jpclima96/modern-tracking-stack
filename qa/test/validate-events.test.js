// Testes do validador de eventos (runner nativo: node --test).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { spawnSync } = require("child_process");
const { validateEvents } = require("../validate-events");

const QA = path.resolve(__dirname, "..");
const load = (rel) => require(path.join(QA, rel));

test("todos os eventos válidos são aceitos", () => {
  const results = validateEvents(load("fixtures/valid-events.json"));
  for (const r of results) {
    assert.equal(r.valid, true, `#${r.index} ${r.event}: ${r.errors}`);
  }
});

test("payloads gerados na Fase 2 (dataLayer) são aceitos", () => {
  const results = validateEvents(load("../gtm/examples/sample-events.json"));
  assert.ok(results.every((r) => r.valid));
});

// Um caso por fixture inválida, na mesma ordem do arquivo.
const expectedErrors = [
  "params.value: obrigatório e ausente", // parâmetro faltando
  "params.quantity: deveria ser integer", // tipo errado
  "params.email: fora do contrato", // parâmetro extra (PII)
  "event: valor não existe no contrato", // nome fora do padrão
  "params.currency: formato inválido (esperado ^[A-Z]{3}$)", // pattern
  "params.quantity: deve ser >= 1", // minimum
  "params.value: deve ser >= 0", // minimum
];

test("cada evento inválido é recusado pelo motivo esperado", () => {
  const results = validateEvents(load("fixtures/invalid-events.json"));
  assert.equal(results.length, expectedErrors.length);
  results.forEach((r, i) => {
    assert.equal(r.valid, false, `#${i} deveria ser inválido`);
    assert.deepEqual(r.errors, [expectedErrors[i]], `#${i} ${r.event}`);
  });
});

test("entrada que não é lista é rejeitada", () => {
  assert.throws(() => validateEvents({ event: "page_view" }), /lista/);
});

test("CLI: código de saída 0 para válidos e 1 para inválidos", () => {
  const run = (file) =>
    spawnSync(process.execPath, ["validate-events.js", file], { cwd: QA });
  assert.equal(run("fixtures/valid-events.json").status, 0);
  assert.equal(run("fixtures/invalid-events.json").status, 1);
});
