#!/usr/bin/env node
/**
 * Aplica a configuração versionada do Airbyte (source.json, destination.json,
 * connection.json) no Airbyte Cloud, pela API pública (ADR 0004 e 0008).
 *
 * Sem dependências: usa o fetch nativo do Node 18+.
 *
 * Uso:
 *   node apply.js           # dry-run: mostra o plano, sem rede e sem segredos
 *   node apply.js --apply   # cria fonte, destino e conexão no Airbyte Cloud
 *
 * Variáveis de ambiente exigidas por --apply (nunca commitadas):
 *   AIRBYTE_CLIENT_ID, AIRBYTE_CLIENT_SECRET  credenciais de uma Application
 *   AIRBYTE_WORKSPACE_ID                      workspace de destino
 *   GCP_PROJECT_ID, GCP_SERVICE_ACCOUNT_JSON  usados pelo destino BigQuery
 *
 * Atenção: cada --apply cria recursos novos. Rodar duas vezes duplica.
 */
const fs = require("fs");
const path = require("path");

const API_URL = "https://api.airbyte.com/v1";
const DIR = __dirname;

function loadConfigs(dir = DIR) {
  const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  return {
    source: read("source.json"),
    destination: read("destination.json"),
    connection: read("connection.json"),
  };
}

/** Lista os nomes ${VAR} usados em um objeto. */
function placeholders(obj) {
  const found = new Set();
  JSON.stringify(obj).replace(/\$\{([A-Z0-9_]+)\}/g, (_, name) => found.add(name));
  return [...found];
}

/** Troca ${VAR} pelo valor do ambiente. Falha listando o que faltar. */
function resolve(obj, env) {
  const missing = placeholders(obj).filter((n) => !env[n]);
  if (missing.length) throw new Error(`Variáveis de ambiente ausentes: ${missing.join(", ")}`);
  const walk = (v) => {
    if (typeof v === "string") return v.replace(/\$\{([A-Z0-9_]+)\}/g, (_, n) => env[n]);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    }
    return v;
  };
  return walk(obj);
}

function plan(configs) {
  const lines = [
    "Plano (dry-run — nada é enviado):",
    `1. POST ${API_URL}/applications/token   (AIRBYTE_CLIENT_ID / AIRBYTE_CLIENT_SECRET)`,
    `2. POST ${API_URL}/sources              "${configs.source.name}" → ${configs.source.configuration.url}`,
    `3. POST ${API_URL}/destinations         "${configs.destination.name}" → dataset ${configs.destination.configuration.dataset_id}`,
    `4. POST ${API_URL}/connections          "${configs.connection.name}" ` +
      `(streams: ${configs.connection.configurations.streams.map((s) => `${s.name}/${s.syncMode}`).join(", ")})`,
    "",
    "Variáveis necessárias para --apply: AIRBYTE_CLIENT_ID, AIRBYTE_CLIENT_SECRET, AIRBYTE_WORKSPACE_ID, " +
      [...new Set([...placeholders(configs.source), ...placeholders(configs.destination)])].join(", "),
  ];
  return lines.join("\n");
}

async function apply({ env = process.env, fetchImpl = fetch, log = console.log, dir = DIR } = {}) {
  const configs = loadConfigs(dir);
  for (const n of ["AIRBYTE_CLIENT_ID", "AIRBYTE_CLIENT_SECRET", "AIRBYTE_WORKSPACE_ID"]) {
    if (!env[n]) throw new Error(`Variável de ambiente ausente: ${n}`);
  }
  const source = resolve(configs.source, env);
  const destination = resolve(configs.destination, env);

  const post = async (url, body, token) => {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${url} respondeu ${res.status}: ${text.slice(0, 300)}`);
    return JSON.parse(text);
  };

  const { access_token: token } = await post(`${API_URL}/applications/token`, {
    client_id: env.AIRBYTE_CLIENT_ID,
    client_secret: env.AIRBYTE_CLIENT_SECRET,
    "grant-type": "client_credentials",
  });
  log("Token obtido.");

  const workspaceId = env.AIRBYTE_WORKSPACE_ID;
  const { sourceId } = await post(`${API_URL}/sources`, { ...source, workspaceId }, token);
  log(`Fonte criada: ${sourceId}`);
  const { destinationId } = await post(`${API_URL}/destinations`, { ...destination, workspaceId }, token);
  log(`Destino criado: ${destinationId}`);
  const { connectionId } = await post(
    `${API_URL}/connections`,
    { ...configs.connection, sourceId, destinationId },
    token
  );
  log(`Conexão criada: ${connectionId}`);
  return { sourceId, destinationId, connectionId };
}

if (require.main === module) {
  if (process.argv.includes("--apply")) {
    apply().catch((err) => {
      console.error(`Falha: ${err.message}`);
      process.exit(1);
    });
  } else {
    console.log(plan(loadConfigs()));
  }
}

module.exports = { loadConfigs, placeholders, resolve, plan, apply, API_URL };
