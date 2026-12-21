// Testes da camada de ingestão (Fase 4). Sem rede: o Airbyte é simulado.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { validateEvents } = require("../validate-events");
const { toDataLayer, PAID } = require("../generate-ingestion-samples");
const airbyte = require("../../ingestion/airbyte/apply");

const ROOT = path.resolve(__dirname, "..", "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const ga4Rows = read("ingestion/ga4/sample/events_sample.ndjson")
  .trim().split("\n").map((l) => JSON.parse(l));
const [spendHeader, ...spendRows] = read("ingestion/airbyte/data/ad_spend.csv")
  .trim().split("\n").map((l) => l.split(","));

// --- Amostra GA4 -----------------------------------------------------------

test("GA4: toda linha tem os campos do export usados no projeto", () => {
  for (const r of ga4Rows) {
    for (const f of ["event_date", "event_timestamp", "event_name", "event_params",
      "user_pseudo_id", "collected_traffic_source"]) {
      assert.ok(f in r, `campo ${f} ausente`);
    }
    assert.match(r.event_date, /^\d{8}$/);
    const day = new Date(r.event_timestamp / 1000).toISOString().slice(0, 10).replace(/-/g, "");
    assert.equal(r.event_date, day, "event_date não bate com event_timestamp");
  }
});

test("GA4: todo evento da amostra cumpre o contrato", () => {
  const invalid = validateEvents(ga4Rows.map(toDataLayer)).filter((r) => !r.valid);
  assert.deepEqual(invalid, []);
});

test("GA4: transaction_id é único entre as compras", () => {
  const ids = ga4Rows.filter((r) => r.event_name === "purchase")
    .map((r) => toDataLayer(r).params.transaction_id);
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length);
});

// --- Custo de mídia --------------------------------------------------------

test("ad_spend.csv: colunas e tipos esperados", () => {
  assert.deepEqual(spendHeader,
    ["date", "platform", "campaign_name", "impressions", "clicks", "spend", "currency"]);
  for (const [date, , , impressions, clicks, spend, currency] of spendRows) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number.isInteger(+impressions) && +impressions >= 0);
    assert.ok(Number.isInteger(+clicks) && +clicks <= +impressions);
    assert.ok(+spend >= 0);
    assert.match(currency, /^[A-Z]{3}$/);
  }
});

test("campanhas pagas são as mesmas na amostra GA4 e no custo", () => {
  const inGa4 = new Set(ga4Rows.map((r) => r.collected_traffic_source.manual_campaign_name).filter(Boolean));
  const inSpend = new Set(spendRows.map((r) => r[2]));
  assert.deepEqual([...inGa4].sort(), [...inSpend].sort());
  assert.deepEqual([...inSpend].sort(), PAID.map((p) => p.campaign).sort());
});

// --- Configuração do Airbyte -----------------------------------------------

test("Airbyte: nenhum segredo real commitado (só placeholders)", () => {
  const { destination } = airbyte.loadConfigs();
  const cfg = destination.configuration;
  assert.equal(cfg.authentication.credentials_json, "${GCP_SERVICE_ACCOUNT_JSON}");
  assert.equal(cfg.project_id, "${GCP_PROJECT_ID}");
  for (const f of ["source.json", "destination.json", "connection.json"]) {
    const text = read(`ingestion/airbyte/${f}`);
    assert.doesNotMatch(text, /private_key|BEGIN PRIVATE|client_secret/i, f);
  }
});

test("Airbyte: fonte lê o CSV versionado e o stream tem o mesmo nome", () => {
  const { source, connection } = airbyte.loadConfigs();
  assert.match(source.configuration.url,
    /raw\.githubusercontent\.com\/.+\/ingestion\/airbyte\/data\/ad_spend\.csv$/);
  assert.equal(connection.configurations.streams[0].name, source.configuration.dataset_name);
});

test("Airbyte: dry-run não exige variáveis nem expõe segredos", () => {
  const out = airbyte.plan(airbyte.loadConfigs());
  assert.match(out, /dry-run/);
  assert.doesNotMatch(out, /private_key/);
});

test("Airbyte: --apply falha listando variáveis ausentes", async () => {
  await assert.rejects(airbyte.apply({ env: {}, fetchImpl: () => assert.fail("não deveria chamar a rede") }),
    /AIRBYTE_CLIENT_ID/);
  assert.throws(() => airbyte.resolve({ a: "${GCP_PROJECT_ID}" }, {}), /GCP_PROJECT_ID/);
});

test("Airbyte: --apply chama a API na ordem certa e encadeia os ids", async () => {
  const env = {
    AIRBYTE_CLIENT_ID: "id", AIRBYTE_CLIENT_SECRET: "secret", AIRBYTE_WORKSPACE_ID: "ws-1",
    GCP_PROJECT_ID: "proj-1", GCP_SERVICE_ACCOUNT_JSON: "{\"fake\":true}",
  };
  const calls = [];
  const replies = [
    { access_token: "tok" }, { sourceId: "src-1" }, { destinationId: "dst-1" }, { connectionId: "con-1" },
  ];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, auth: opts.headers.Authorization, body: JSON.parse(opts.body) });
    return { ok: true, status: 200, text: async () => JSON.stringify(replies[calls.length - 1]) };
  };
  const result = await airbyte.apply({ env, fetchImpl, log: () => {} });

  assert.deepEqual(result, { sourceId: "src-1", destinationId: "dst-1", connectionId: "con-1" });
  assert.deepEqual(calls.map((c) => c.url.replace(airbyte.API_URL, "")),
    ["/applications/token", "/sources", "/destinations", "/connections"]);
  assert.equal(calls[0].auth, undefined);
  assert.ok(calls.slice(1).every((c) => c.auth === "Bearer tok"));
  assert.equal(calls[1].body.workspaceId, "ws-1");
  assert.equal(calls[2].body.configuration.project_id, "proj-1");
  assert.equal(calls[3].body.sourceId, "src-1");
  assert.equal(calls[3].body.destinationId, "dst-1");
});
