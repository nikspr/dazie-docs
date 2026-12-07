// Writes the API reference pages from api-reference/openapi.json, one MDX page per operation,
// and the matching "API reference" group in docs.json.
// Mintlify's generated API pages jump from the H1 to H4 section titles, which agents split badly;
// these pages use H2 and H3 only. Run `node scripts/build-api-pages.mjs` after changing openapi.json.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const spec = JSON.parse(readFileSync(join(root, "api-reference/openapi.json"), "utf8"));
const server = spec.servers[0].url;
const GROUP = "API reference";

export const slug = (text) =>
  text.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const deref = (node) => {
  if (!node?.$ref) return node;
  return deref(node.$ref.replace(/^#\//, "").split("/").reduce((at, key) => at[key], spec));
};
const refName = (node) => node?.$ref?.split("/").pop();

function typeOf(raw) {
  const node = deref(raw);
  if (!node || Object.keys(node).length === 0) return "any";
  const name = refName(raw);
  if (node.enum) return `${name ? `${name}: ` : ""}${node.enum.map((v) => `\`${v}\``).join(", ")}`;
  const types = [].concat(node.type ?? "object");
  const parts = types.map((t) => {
    if (t === "array") return `array of ${typeOf(node.items)}`;
    if (t === "object" && name) return name;
    if (node.format && t === "string") return `string (${node.format})`;
    return t;
  });
  return parts.join(" or ");
}

function limits(raw) {
  const node = deref(raw) ?? {};
  const out = [];
  if (node.minLength !== undefined || node.maxLength !== undefined)
    out.push(`${node.minLength ?? 0} to ${node.maxLength ?? "any"} characters`);
  if (node.minimum !== undefined || node.maximum !== undefined)
    out.push(`${node.minimum ?? "any"} to ${node.maximum ?? "any"}`);
  if (node.maxItems !== undefined) out.push(`at most ${node.maxItems} items`);
  if (node.default !== undefined) out.push(`default \`${node.default}\``);
  if (node.example !== undefined) out.push(`example \`${node.example}\``);
  return out;
}

const cell = (text) => String(text ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const describe = (raw, extra) =>
  cell([extra ?? deref(raw)?.description, ...limits(raw)].filter(Boolean).join(". "));

/** Rows for an object's fields, nested objects and arrays of objects flattened with dotted names. */
function fields(raw, prefix = "", seen = new Set()) {
  const node = deref(raw);
  const required = new Set(node?.required ?? []);
  const rows = [];
  for (const [name, prop] of Object.entries(node?.properties ?? {})) {
    const path = `${prefix}${name}`;
    rows.push(`| \`${path}\` | ${cell(typeOf(prop))} | ${required.has(name) ? "Yes" : "No"} | ${describe(prop)} |`);
    const inner = deref(prop);
    const types = [].concat(inner?.type ?? []);
    const key = refName(prop) ?? refName(inner?.items);
    if (key && seen.has(key)) continue;
    const next = new Set(seen).add(key);
    if (types.includes("object") && inner.properties) rows.push(...fields(prop, `${path}.`, next));
    if (types.includes("array") && deref(inner.items)?.properties) rows.push(...fields(inner.items, `${path}[].`, next));
  }
  return rows;
}

const table = (rows) => (rows.length ? ["| Name | Type | Required | Description |", "|---|---|---|---|", ...rows] : []);

const placeholder = (raw) => {
  const node = deref(raw);
  if (node?.enum) return node.enum[0];
  const t = [].concat(node?.type ?? "string")[0];
  return t === "integer" || t === "number" ? 1 : t === "boolean" ? true : t === "array" ? [] : `<${t}>`;
};

function page(path, method, op) {
  const params = (op.parameters ?? []).map((p) => ({ ...deref(p) }));
  const body = deref(op.requestBody)?.content?.["application/json"]?.schema;
  const lines = [
    "---",
    `title: ${JSON.stringify(op.summary)}`,
    `description: ${JSON.stringify(op.description)}`,
    "---",
    "",
    "```http",
    `${method.toUpperCase()} ${server}${path}`,
    "```",
    "",
  ];

  const request = [];
  for (const [where, heading] of [["path", "Path parameters"], ["query", "Query parameters"]]) {
    const rows = params
      .filter((p) => p.in === where)
      .map((p) => `| \`${p.name}\` | ${cell(typeOf(p.schema))} | ${p.required ? "Yes" : "No"} | ${describe(p.schema, p.description)} |`);
    if (rows.length) request.push(`### ${heading}`, "", ...table(rows), "");
  }
  if (body) {
    const bodyNode = deref(body);
    const note = bodyNode.minProperties ? `Send at least ${bodyNode.minProperties} of these fields.` : "";
    request.push("### Body", "", ...(note ? [note, ""] : []), ...table(fields(body)), "");
  }
  if (request.length) lines.push("## Request", "", ...request);

  const responses = Object.entries(op.responses);
  const [okStatus, okRaw] = responses.find(([status]) => status.startsWith("2"));
  const ok = deref(okRaw);
  const okSchema = ok.content?.["application/json"]?.schema;
  lines.push("## Response", "", `### ${okStatus} ${ok.description}`, "");
  if (okSchema) {
    const okNode = deref(okSchema);
    const rows = [].concat(okNode.type).includes("array")
      ? fields(okNode.items, "[].")
      : fields(okSchema);
    if ([].concat(okNode.type).includes("array")) lines.push(`An array of ${typeOf(okNode.items)}.`, "");
    lines.push(...table(rows), "");
  }

  const errors = responses.filter(([status]) => !status.startsWith("2"));
  if (errors.length) {
    lines.push("## Errors", "", "| Status | When |", "|---|---|");
    for (const [status, raw] of errors) lines.push(`| ${status} | ${cell(deref(raw).description)} |`);
    lines.push("", "Every error has the shape described in [Errors](/api-reference/introduction#errors).", "");
  }

  const url = `${server}${path.replace(/\{[^}]+\}/g, "1")}`;
  const curl = [`curl${method === "get" ? "" : ` -X ${method.toUpperCase()}`} "${url}"`, `  -H "Authorization: Bearer $DAZIE_TOKEN"`];
  if (body) {
    const bodyNode = deref(body);
    const keys = bodyNode.required ?? Object.keys(bodyNode.properties).slice(0, bodyNode.minProperties ?? 1);
    const example = Object.fromEntries(keys.map((k) => [k, placeholder(bodyNode.properties[k])]));
    curl.push(`  -H "Content-Type: application/json"`, `  -d '${JSON.stringify(example)}'`);
  }
  lines.push("## Example", "", "```bash", curl.join(" \\\n"), "```", "");
  return lines.join("\n");
}

const groups = new Map();
for (const [path, ops] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(ops)) {
    if (typeof op !== "object" || !op.summary) continue;
    const tag = op.tags[0];
    const file = `api-reference/${slug(tag)}/${slug(op.summary)}`;
    mkdirSync(join(root, dirname(file)), { recursive: true });
    writeFileSync(join(root, `${file}.mdx`), page(path, method, op));
    if (!groups.has(tag)) groups.set(tag, []);
    groups.get(tag).push(file);
  }
}

const order = spec.tags.map((t) => t.name);
const docsPath = join(root, "docs.json");
const docs = JSON.parse(readFileSync(docsPath, "utf8"));
const navGroups = docs.navigation.groups;
const at = navGroups.findIndex((g) => g.group === GROUP);
if (at === -1) throw new Error(`docs.json has no "${GROUP}" group`);
navGroups[at] = {
  group: GROUP,
  pages: [...groups].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([group, pages]) => ({ group, pages })),
};
writeFileSync(docsPath, `${JSON.stringify(docs, null, 2)}\n`);
console.log([...groups.values()].flat().join("\n"));
