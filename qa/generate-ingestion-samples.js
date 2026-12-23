#!/usr/bin/env node
/**
 * Gera os dados de exemplo da camada de ingestão (modo offline, ADR 0003):
 *
 *   ingestion/ga4/sample/events_sample.ndjson
 *     Eventos no formato do export GA4 → BigQuery (uma linha JSON por evento,
 *     com event_params como lista de chave/valor).
 *
 *   ingestion/airbyte/data/ad_spend.csv
 *     Custo de mídia por dia e campanha, lido pelo Airbyte (conector File).
 *
 *   qa/fixtures/dq/events_bad.ndjson
 *     A mesma amostra GA4 com 5 problemas plantados de propósito, para o teste
 *     negativo de Data Quality (Fase 7, qa/dq-negative.js).
 *
 * Tudo é determinístico (seed fixa): rodar de novo produz os mesmos bytes.
 * Cada evento gerado é convertido de volta para o formato da dataLayer e
 * validado contra o contrato (qa/validate-events.js). As campanhas pagas da
 * amostra GA4 e do CSV de custo são as mesmas.
 *
 * Uso:
 *   node generate-ingestion-samples.js          # escreve os arquivos
 *   node generate-ingestion-samples.js --check  # falha se estiverem
 *                                                # desatualizados (CI)
 */
const fs = require("fs");
const path = require("path");
const { validateEvents } = require("./validate-events");

const ROOT = path.resolve(__dirname, "..");
const GA4_PATH = path.join(ROOT, "ingestion", "ga4", "sample", "events_sample.ndjson");
const SPEND_PATH = path.join(ROOT, "ingestion", "airbyte", "data", "ad_spend.csv");
const BAD_PATH = path.join(ROOT, "qa", "fixtures", "dq", "events_bad.ndjson");

// Parâmetros que o GA4 adiciona sozinho. Ficam fora do contrato do produto
// (não são enviados pela dataLayer) e são ignorados na validação.
const GA4_AUTOMATIC_PARAMS = ["ga_session_id", "ga_session_number"];

const SEED = 20261101;
const START_DATE = "2026-11-01";
const DAYS = 7;
const SESSIONS_PER_DAY = 10;

const PRODUCTS = [
  { item_id: "SKU-101", item_name: "Camiseta Básica", price: 59.9 },
  { item_id: "SKU-102", item_name: "Moletom Canguru", price: 189.9 },
  { item_id: "SKU-103", item_name: "Boné Aba Curva", price: 79.9 },
  { item_id: "SKU-104", item_name: "Meia Kit 3 Pares", price: 39.9 },
];

// Origens de tráfego. As campanhas pagas existem também no ad_spend.csv.
const TRAFFIC = [
  { weight: 3, source: "google", medium: "cpc", campaign: "bf_search_brand", platform: "google_ads" },
  { weight: 2, source: "facebook", medium: "paid_social", campaign: "bf_remarketing", platform: "meta_ads" },
  { weight: 2, source: "google", medium: "organic", campaign: null },
  { weight: 1, source: "(direct)", medium: "(none)", campaign: null },
];
const PAID = TRAFFIC.filter((t) => t.campaign);

/** PRNG determinístico (mulberry32). */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round2 = (n) => Math.round(n * 100) / 100;

function pickWeighted(rand, list) {
  const total = list.reduce((s, x) => s + x.weight, 0);
  let r = rand() * total;
  for (const x of list) {
    if ((r -= x.weight) < 0) return x;
  }
  return list[list.length - 1];
}

function addDays(isoDate, n) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Converte um valor do contrato para o formato de event_params do GA4. */
function ga4Param(key, value) {
  if (Number.isInteger(value)) return { key, value: { int_value: value } };
  if (typeof value === "number") return { key, value: { double_value: value } };
  return { key, value: { string_value: String(value) } };
}

/** Monta a jornada de uma sessão como uma lista de { event, params }. */
function buildJourney(rand, sessionKey) {
  const product = PRODUCTS[Math.floor(rand() * PRODUCTS.length)];
  const events = [
    {
      event: "page_view",
      params: {
        page_location: `https://loja.exemplo.com/produto/${product.item_id.toLowerCase()}`,
        page_title: `${product.item_name} · Loja Exemplo`,
      },
    },
  ];
  if (rand() < 0.1) events.push({ event: "sign_up", params: { method: rand() < 0.5 ? "email" : "google" } });
  if (rand() >= 0.75) return events;

  events.push({
    event: "view_item",
    params: { item_id: product.item_id, item_name: product.item_name, price: product.price, currency: "BRL" },
  });
  if (rand() >= 0.45) return events;

  const quantity = 1 + Math.floor(rand() * 3);
  const value = round2(product.price * quantity);
  events.push({ event: "add_to_cart", params: { item_id: product.item_id, quantity, value, currency: "BRL" } });
  if (rand() >= 0.6) return events;

  events.push({ event: "begin_checkout", params: { value, currency: "BRL", num_items: quantity } });
  if (rand() >= 0.7) return events;

  events.push({
    event: "purchase",
    params: { transaction_id: `T-${sessionKey}`, value, currency: "BRL", num_items: quantity },
  });
  return events;
}

function generate() {
  const rand = rng(SEED);
  const rows = [];
  const dataLayerEvents = [];

  for (let day = 0; day < DAYS; day++) {
    const date = addDays(START_DATE, day);
    const dayStartMicros = Date.parse(`${date}T00:00:00Z`) * 1000;

    for (let s = 0; s < SESSIONS_PER_DAY; s++) {
      const traffic = pickWeighted(rand, TRAFFIC);
      const sessionKey = `${date.replace(/-/g, "")}-${s + 1}`;
      // Sessões espalhadas entre 08:00 e 22:00 (UTC), eventos a cada ~40s.
      let ts = dayStartMicros + Math.floor((8 + rand() * 14) * 3600) * 1e6;
      // No GA4, ga_session_id é o início da sessão em segundos; o sufixo do
      // user_pseudo_id é o primeiro acesso (aqui, a própria sessão).
      const gaSessionId = Math.floor(ts / 1e6);
      const userPseudoId = `${100000000 + Math.floor(rand() * 899999999)}.${gaSessionId}`;

      for (const evt of buildJourney(rand, sessionKey)) {
        dataLayerEvents.push(evt);
        ts += Math.floor((20 + rand() * 40) * 1e6);
        rows.push({
          event_date: date.replace(/-/g, ""),
          event_timestamp: ts,
          event_name: evt.event,
          event_params: [
            ...Object.entries(evt.params).map(([k, v]) => ga4Param(k, v)),
            ga4Param("ga_session_id", gaSessionId),
            ga4Param("ga_session_number", 1),
          ],
          user_pseudo_id: userPseudoId,
          device: { category: rand() < 0.65 ? "mobile" : "desktop" },
          geo: { country: "Brazil" },
          collected_traffic_source: {
            manual_source: traffic.source,
            manual_medium: traffic.medium,
            manual_campaign_name: traffic.campaign,
          },
          platform: "WEB",
        });
      }
    }
  }

  // Custo de mídia: uma linha por dia e campanha paga.
  const spendLines = ["date,platform,campaign_name,impressions,clicks,spend,currency"];
  for (let day = 0; day < DAYS; day++) {
    const date = addDays(START_DATE, day);
    for (const c of PAID) {
      const impressions = 2000 + Math.floor(rand() * 3000);
      const clicks = Math.floor(impressions * (0.01 + rand() * 0.02));
      const spend = round2(clicks * (0.8 + rand() * 1.2));
      spendLines.push(`${date},${c.platform},${c.campaign},${impressions},${clicks},${spend.toFixed(2)},BRL`);
    }
  }

  return { rows, dataLayerEvents, spendCsv: spendLines.join("\n") + "\n" };
}

const sessionOf = (r) => `${r.user_pseudo_id}|${r.event_params.find((p) => p.key === "ga_session_id").value.int_value}`;
const paramOf = (r, key) => r.event_params.find((p) => p.key === key);

/**
 * Planta problemas de dado que passam no contrato de coleta, mas que o
 * warehouse precisa pegar (Fase 7). Cada um corresponde a um teste do dbt.
 */
function corrupt(goodRows) {
  const MISSING_DAY = "20261104";
  // 1. Dia sem eventos (export do GA4 que falhou num dia).
  let rows = goodRows.filter((r) => r.event_date !== MISSING_DAY).map((r) => structuredClone(r));
  const purchases = rows.filter((r) => r.event_name === "purchase");

  // 2. Compra duplicada: o mesmo purchase de novo, 5 segundos depois.
  const dup = structuredClone(purchases[0]);
  dup.event_timestamp += 5e6;
  rows.push(dup);

  // 3. Compra sem checkout: some o begin_checkout de outra sessão com compra.
  const noCheckout = sessionOf(purchases[1]);
  rows = rows.filter((r) => !(sessionOf(r) === noCheckout && r.event_name === "begin_checkout"));

  // 4. Valor absurdo num terceiro pedido (passa no contrato: é >= 0).
  paramOf(purchases[2], "value").value = { double_value: 99999.0 };

  // 5. Erro de digitação na UTM de uma sessão paga.
  const typoSession = sessionOf(rows.find((r) => r.collected_traffic_source.manual_campaign_name === "bf_search_brand"));
  for (const r of rows) {
    if (sessionOf(r) === typoSession) r.collected_traffic_source.manual_campaign_name = "bf_serch_brand";
  }

  return rows.sort((a, b) => a.event_timestamp - b.event_timestamp);
}

/** Converte uma linha do export GA4 de volta para { event, params } do contrato. */
function toDataLayer(row) {
  const params = {};
  for (const p of row.event_params) {
    if (GA4_AUTOMATIC_PARAMS.includes(p.key)) continue;
    const v = p.value;
    params[p.key] = v.string_value ?? v.int_value ?? v.double_value;
  }
  return { event: row.event_name, params };
}

function main() {
  const check = process.argv.includes("--check");
  const { rows, spendCsv } = generate();

  // Gate: todo evento da amostra precisa cumprir o contrato.
  const invalid = validateEvents(rows.map(toDataLayer)).filter((r) => !r.valid);
  if (invalid.length) {
    console.error("Amostra GA4 viola o contrato:", JSON.stringify(invalid, null, 2));
    process.exit(1);
  }

  const ga4Out = rows.map((r) => JSON.stringify(r)).join("\n") + "\n";

  // A amostra corrompida também cumpre o contrato: os problemas plantados
  // são do tipo que a coleta não vê e o warehouse precisa pegar.
  const badRows = corrupt(rows);
  const badInvalid = validateEvents(badRows.map(toDataLayer)).filter((r) => !r.valid);
  if (badInvalid.length) {
    console.error("Amostra corrompida viola o contrato:", JSON.stringify(badInvalid, null, 2));
    process.exit(1);
  }
  const badOut = badRows.map((r) => JSON.stringify(r)).join("\n") + "\n";

  if (check) {
    const cur = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");
    if (cur(GA4_PATH) !== ga4Out || cur(SPEND_PATH) !== spendCsv || cur(BAD_PATH) !== badOut) {
      console.error("Amostras de ingestão desatualizadas. Rode: npm run generate");
      process.exit(1);
    }
    console.log(`OK: amostras de ingestão consistentes (${rows.length} eventos GA4, ` +
      `${spendCsv.trim().split("\n").length - 1} linhas de custo).`);
    return;
  }

  fs.mkdirSync(path.dirname(GA4_PATH), { recursive: true });
  fs.mkdirSync(path.dirname(SPEND_PATH), { recursive: true });
  fs.writeFileSync(GA4_PATH, ga4Out);
  fs.writeFileSync(SPEND_PATH, spendCsv);
  fs.mkdirSync(path.dirname(BAD_PATH), { recursive: true });
  fs.writeFileSync(BAD_PATH, badOut);
  console.log(`Amostras geradas: ${rows.length} eventos GA4, ` +
    `${spendCsv.trim().split("\n").length - 1} linhas de custo (eventos válidos no contrato).`);
}

if (require.main === module) main();

module.exports = { toDataLayer, GA4_AUTOMATIC_PARAMS, PAID };
