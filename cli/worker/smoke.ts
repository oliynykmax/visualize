// Usage: bun worker/smoke.ts BASE_URL
// Hits a running Worker (wrangler dev or production) and compares every example against the native CLI renderer.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { prepare } from "../src/card";
import { toPng, toSvg } from "../src/render";

const base = (process.argv[2] ?? "http://localhost:8787").replace(/\/$/, "");
const dir = join(import.meta.dir, "../../examples");
let failed = 0;

function expect(ok: boolean, what: string, detail?: unknown) {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${ok || detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const post = (path: string, body: string) => fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body });

for (const path of ["/", "/llms.txt", "/spec.md", "/openapi.json", "/v1/templates"]) {
  const r = await fetch(base + path);
  expect(r.status === 200, `GET ${path} ${r.status} ${r.headers.get("content-type")}`);
}

const catalog = (await (await fetch(base + "/v1/templates")).json()) as { examples: Record<string, string> };
const names = readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => f.slice(0, -5));
expect(JSON.stringify(Object.keys(catalog.examples)) === JSON.stringify(names), "catalog lists every example", Object.keys(catalog.examples));

for (const name of names) {
  const text = readFileSync(join(dir, `${name}.json`), "utf8");
  const served = await (await fetch(`${base}/examples/${name}.json`)).json();
  expect(JSON.stringify(served) === JSON.stringify(JSON.parse(text)), `GET /examples/${name}.json matches the file`);

  const card = prepare(JSON.parse(text));
  const checked = (await (await post("/v1/check", text)).json()) as { cards: unknown[] };
  const local = { template: card.template, ...(card.summary === undefined ? {} : { summary: card.summary }), warnings: card.warnings };
  expect(JSON.stringify(checked.cards?.[0]) === JSON.stringify(local), `check ${name} matches CLI metadata`, checked);

  const svg = await post("/v1/render?format=svg", text);
  expect(svg.status === 200 && (await svg.text()) === (await toSvg(card.node)), `render ${name} svg is byte-identical to the CLI`);

  const png = await post("/v1/render", text);
  const bytes = new Uint8Array(await png.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const size = png.status === 200 ? `${view.getUint32(16)}x${view.getUint32(20)}` : String(png.status);
  const same = Buffer.from(bytes).equals(await toPng(card.node, 2));
  expect(size === "3200x1800" && same, `render ${name} png ${size} matches the CLI bytes`);
}

const one = readFileSync(join(dir, "compare-pills.json"), "utf8");
const half = await post("/v1/render?scale=0.5", one);
expect(half.status === 200 && new DataView(await half.arrayBuffer()).getUint32(16) === 800, "scale=0.5 renders 800 wide");
const header = JSON.parse(half.headers.get("visualize-card") ?? "null");
expect(header?.template === "compare" && header?.width === 800 && typeof header?.summary?.hero === "string", "Visualize-Card header parses", header);

const cases: [string, Response, number][] = [
  ["invalid spec", await post("/v1/check", '{"template":"bars","series":["a"],"rows":[]}'), 422],
  ["invalid spec on render", await post("/v1/render", '{"template":"nope"}'), 422],
  ["invalid JSON", await post("/v1/check", "{"), 400],
  ["array on render", await post("/v1/render", `[${one}]`), 400],
  ["batch over 20", await post("/v1/check", `[${Array(21).fill(one).join(",")}]`), 422],
  ["body over 256 KiB", await post("/v1/check", `{"template":"line","pad":"${"x".repeat(300_000)}"}`), 413],
  ["scale below one pixel", await post("/v1/render?scale=0.00001", one), 400],
  ["scale above 2", await post("/v1/render?scale=3", one), 400],
  ["format gif", await post("/v1/render?format=gif", one), 400],
  ["GET on render", await fetch(base + "/v1/render"), 405],
  ["unknown example", await fetch(base + "/examples/constructor.json"), 404],
  ["unknown route", await fetch(base + "/nope"), 404],
];
for (const [what, r, status] of cases) {
  const body = await r.text();
  expect(r.status === status && body.includes('"ok": false'), `${what} -> ${r.status}`, body);
}
const batch = (await (await post("/v1/check", `[${one},{"template":"compare"}]`)).json()) as { errors: { card: number; path: string }[] };
expect(batch.errors?.[0]?.card === 1, "batch error names the failing card", batch);
const pre = await fetch(base + "/v1/render", { method: "OPTIONS" });
expect(pre.status === 204 && pre.headers.get("access-control-allow-origin") === "*", "CORS preflight");

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
