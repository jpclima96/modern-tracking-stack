#!/usr/bin/env node
/**
 * Valida eventos capturados contra o contrato (tracking-plan/schema.json).
 *
 * Entrada: um arquivo JSON com uma lista de eventos no formato da dataLayer:
 *   [ { "event": "add_to_cart", "params": { ... } }, ... ]
 *
 * Saída: um relatório por evento (válido / inválido + motivo). O processo
 * termina com código 1 se houver qualquer evento inválido — assim o validador
 * pode ser usado como portão no CI.
 *
 * Toda regra vem do schema.json, que é gerado do events.yaml. Este arquivo não
 * reescreve nenhuma regra do contrato: só aplica o schema e traduz os erros.
 *
 * Uso:
 *   node validate-events.js <arquivo.json>
 */
const fs = require("fs");
const path = require("path");
const Ajv2020 = require("ajv/dist/2020");

const SCHEMA_PATH = path.resolve(__dirname, "..", "tracking-plan", "schema.json");

function loadValidator(schemaPath = SCHEMA_PATH) {
  const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  return ajv.compile(schema);
}

/** "/params/quantity" -> "params.quantity" ("" -> "evento") */
function toPath(instancePath) {
  if (!instancePath) return "evento";
  return instancePath.slice(1).split("/").join(".");
}

/** Traduz um erro do Ajv para uma frase curta em português. */
function describeError(err) {
  const where = toPath(err.instancePath);
  switch (err.keyword) {
    case "required": {
      const base = where === "evento" ? "" : `${where}.`;
      return `${base}${err.params.missingProperty}: obrigatório e ausente`;
    }
    case "type":
      return `${where}: deveria ser ${err.params.type}`;
    case "additionalProperties": {
      const base = where === "evento" ? "" : `${where}.`;
      return `${base}${err.params.additionalProperty}: fora do contrato`;
    }
    case "enum":
      return `${where}: valor não existe no contrato`;
    case "pattern":
      return `${where}: formato inválido (esperado ${err.params.pattern})`;
    case "minimum":
      return `${where}: deve ser >= ${err.params.limit}`;
    default:
      return `${where}: ${err.message}`;
  }
}

/**
 * Valida uma lista de eventos. Retorna um resultado por evento:
 *   { index, event, valid, errors: [string] }
 */
function validateEvents(events, validate = loadValidator()) {
  if (!Array.isArray(events)) {
    throw new Error("A entrada deve ser uma lista (array) de eventos.");
  }
  return events.map((evt, index) => {
    const valid = validate(evt);
    // Erros "if" são ruído do allOf/if/then: o erro real vem logo ao lado.
    const errors = valid
      ? []
      : [...new Set(
          validate.errors.filter((e) => e.keyword !== "if").map(describeError)
        )];
    const event = evt && typeof evt.event === "string" ? evt.event : "(sem nome)";
    return { index, event, valid, errors };
  });
}

function formatReport(results) {
  const lines = [];
  for (const r of results) {
    if (r.valid) {
      lines.push(`✓ #${r.index} ${r.event}`);
    } else {
      for (const e of r.errors) lines.push(`✗ #${r.index} ${r.event} → ${e}`);
    }
  }
  const invalid = results.filter((r) => !r.valid).length;
  lines.push("");
  lines.push(
    `${results.length} eventos · ${results.length - invalid} válidos · ` +
      `${invalid} inválidos`
  );
  return lines.join("\n");
}

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("Uso: node validate-events.js <arquivo.json>");
    process.exit(2);
  }
  const events = JSON.parse(fs.readFileSync(file, "utf8"));
  const results = validateEvents(events);
  console.log(formatReport(results));
  if (results.some((r) => !r.valid)) process.exit(1);
}

if (require.main === module) main();

module.exports = { validateEvents, formatReport, loadValidator };
