#!/usr/bin/env node
/**
 * Teste negativo de Data Quality (Fase 7).
 *
 * Roda `dbt build` sobre a amostra corrompida (qa/fixtures/dq/events_bad.ndjson)
 * e confere, pelo run_results.json do dbt, que EXATAMENTE os testes esperados
 * falham ou avisam — nem mais, nem menos. Dois cenários:
 *
 *   1. gate     — amostra inteira. Os testes de ERRO na staging falham e o dbt
 *                 não constrói intermediate nem marts: dado ruim não avança.
 *   2. avisos   — mesma amostra, sem os testes de erro. Os marts são
 *                 construídos e cada AVISO dispara pelo seu problema.
 *
 * Problemas plantados → teste que deve reagir:
 *   dia 2026-11-04 sem eventos      → assert_no_missing_event_days (erro)
 *   referência 4 dias após o fim     → assert_events_are_fresh (erro)
 *   purchase duplicado               → warn_duplicate_purchases_at_source (aviso)
 *   sessão com compra sem checkout   → warn_purchase_without_checkout (aviso)
 *   UTM "bf_serch_brand"             → warn_campaign_without_spend (aviso)
 *   pedido de R$ 99.999              → warn_fct_orders_revenue_acima_do_teto (aviso)
 *
 * Requer o ambiente do dbt (dbt/.venv). Uso: npm run dq:negative
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const DBT_DIR = path.resolve(__dirname, "..", "dbt");
const DBT = path.join(DBT_DIR, ".venv", "bin", "dbt");
const TARGET_PATH = "target-dq-negative";

const BLOCKING = ["assert_no_missing_event_days", "assert_events_are_fresh"];
const MARTS = ["fct_sessions", "fct_orders", "fct_campaign_performance_daily"];

const SCENARIOS = [
  {
    name: "gate",
    // "agora" = 4 dias depois do último evento: simula o export parado.
    vars: { as_of: "2026-11-11 00:00:00" },
    exclude: [],
    expectedTests: {
      assert_no_missing_event_days: "fail",
      assert_events_are_fresh: "fail",
      warn_duplicate_purchases_at_source: "warn",
    },
    // Tudo que depende da staging com erro fica sem rodar.
    allowSkipped: true,
    expectMartsBuilt: false,
  },
  {
    name: "avisos",
    vars: {},
    exclude: BLOCKING,
    expectedTests: {
      warn_duplicate_purchases_at_source: "warn",
      warn_purchase_without_checkout: "warn",
      warn_campaign_without_spend: "warn",
      warn_fct_orders_revenue_acima_do_teto: "warn",
    },
    allowSkipped: false,
    expectMartsBuilt: true,
  },
];

function runDbt(scenario) {
  const vars = JSON.stringify({ ga4_sample_path: "../qa/fixtures/dq/events_bad.ndjson", ...scenario.vars });
  const args = ["build", "--vars", vars, "--target-path", TARGET_PATH];
  if (scenario.exclude.length) args.push("--exclude", ...scenario.exclude);
  return spawnSync(DBT, args, {
    cwd: DBT_DIR,
    encoding: "utf8",
    env: { ...process.env, DBT_DUCKDB_PATH: "mts_dq_negative.duckdb", PYTHONWARNINGS: "ignore" },
  });
}

/** Nome legível: test.<projeto>.<nome>.<hash> | unit_test.<projeto>.<modelo>.<nome> | model.<projeto>.<nome> */
function nameOf(uniqueId) {
  const parts = uniqueId.split(".");
  return parts[0] === "unit_test" ? parts[3] : parts[2];
}

function readResults(runResultsPath) {
  const { results } = JSON.parse(fs.readFileSync(runResultsPath, "utf8"));
  const tests = {};
  const models = {};
  for (const r of results) {
    const kind = r.unique_id.split(".")[0];
    if (kind === "model") models[nameOf(r.unique_id)] = r.status;
    else if (kind === "test" || kind === "unit_test") tests[nameOf(r.unique_id)] = r.status;
  }
  return { tests, models };
}

function checkScenario(scenario, { tests, models }) {
  const problems = [];
  const notPassing = Object.fromEntries(Object.entries(tests).filter(([, s]) => s !== "pass"));
  for (const [name, status] of Object.entries(scenario.expectedTests)) {
    if (notPassing[name] !== status) problems.push(`esperado ${name} = ${status}, veio ${tests[name] || "ausente"}`);
  }
  for (const [name, status] of Object.entries(notPassing)) {
    if (name in scenario.expectedTests) continue;
    if (status === "skipped" && scenario.allowSkipped) continue;
    problems.push(`inesperado: ${name} = ${status}`);
  }
  for (const mart of MARTS) {
    const built = models[mart] === "success";
    if (built !== scenario.expectMartsBuilt) {
      problems.push(`mart ${mart}: esperado ${scenario.expectMartsBuilt ? "construído" : "não construído"}, veio ${models[mart]}`);
    }
  }
  return { problems, notPassing };
}

function main() {
  if (!fs.existsSync(DBT)) {
    console.error(`dbt não encontrado em ${DBT}. Instale: cd dbt && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`);
    process.exit(2);
  }
  const resultsPath = path.join(DBT_DIR, TARGET_PATH, "run_results.json");
  const allProblems = [];
  for (const scenario of SCENARIOS) {
    fs.rmSync(resultsPath, { force: true });
    const run = runDbt(scenario);
    if (!fs.existsSync(resultsPath)) {
      console.error("dbt não gerou run_results.json:\n" + run.stdout + run.stderr);
      process.exit(2);
    }
    const results = readResults(resultsPath);
    const { problems, notPassing } = checkScenario(scenario, results);
    const skipped = Object.values(notPassing).filter((s) => s === "skipped").length;
    console.log(`\n== cenário: ${scenario.name} ==`);
    for (const [name, status] of Object.entries(notPassing)) {
      if (status !== "skipped") console.log(`${status.toUpperCase().padEnd(4)} ${name}`);
    }
    if (skipped) console.log(`(${skipped} testes não rodaram porque dependem de dados bloqueados)`);
    console.log(`marts construídos: ${MARTS.filter((m) => results.models[m] === "success").length}/${MARTS.length}`);
    allProblems.push(...problems.map((p) => `[${scenario.name}] ${p}`));
  }

  if (allProblems.length) {
    console.error("\nTeste negativo FALHOU:\n- " + allProblems.join("\n- "));
    process.exit(1);
  }
  console.log("\nOK: o gate bloqueou o dado ruim, e cada problema plantado foi detectado pelo teste certo, sem nada além deles.");
}

main();
