import { catalog } from "../src/catalog";
import { HEIGHT } from "../src/theme";
import {
  CORS, DOCS_CACHE, DEFAULT_SCALE, MAX_BATCH, MAX_BODY, MAX_SCALE, MIN_SCALE,
  HttpError, check, errorResponse, json, renderOptions, text, tooLarge,
} from "../src/http";
import spec from "../../references/spec.md";
import examples from "./examples.gen.json";

type Env = {
  RENDER_LIMITER: RateLimit;
  RENDER_ORIGIN: string;
  RENDER_TOKEN?: string;
};

const EXAMPLES: Record<string, unknown> = examples;

async function render(request: Request, url: URL, env: Env): Promise<Response> {
  renderOptions(url);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) throw tooLarge();
  const { success } = await env.RENDER_LIMITER.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
  if (!success) throw new HttpError(429, [{ message: "too many renders from this address, retry in a minute" }], { "retry-after": "60" });

  const origin = new URL(env.RENDER_ORIGIN);
  origin.search = url.search;
  const headers = new Headers();
  if (env.RENDER_TOKEN) headers.set("authorization", "Bearer " + env.RENDER_TOKEN);
  let response: Response;
  try {
    response = await fetch(origin, { method: "POST", headers, body: request.body, redirect: "manual" });
  } catch {
    throw new HttpError(503, [{ message: "rendering is temporarily unavailable" }]);
  }
  if (response.status === 401 || response.status >= 500 || (response.status >= 300 && response.status < 400)) {
    console.error("Render origin response", response.status);
    throw new HttpError(503, [{ message: "rendering is temporarily unavailable" }]);
  }
  return response;
}

function templates(origin: string) {
  return {
    ok: true,
    ...catalog(),
    examples: Object.fromEntries(Object.keys(EXAMPLES).map((name) => [name, `${origin}/examples/${name}.json`])),
  };
}

function llms(origin: string): string {
  const names = Object.keys(EXAMPLES);
  return `# visualize

> JSON spec in, 3200x1800 benchmark or change card out. The CLI's templates as an HTTP API for agents. No key needed.

Pass raw before and after values. The API derives deltas, ratios and percentages and words them by direction, so the card and your prose agree. Quote \`summary.hero\` or \`summary.text\` from the response.

## Endpoints

- POST ${origin}/v1/check — validate one spec or an array of up to ${MAX_BATCH}. Returns {"ok":true,"cards":[{"template","summary","warnings"}]} or 422 {"ok":false,"errors":[{"card","path","message"}]}.
- POST ${origin}/v1/render — render one spec. PNG by default at scale ${DEFAULT_SCALE} (3200x1800). \`?format=svg\` returns 1600x900 SVG. \`?scale=N\` with 1/${HEIGHT} <= N <= ${MAX_SCALE}. The \`Visualize-Card\` response header holds {"template","summary","warnings","width","height"} as JSON.
- GET ${origin}/v1/templates — templates, layouts, metrics and their wording, accents, themes, example URLs.
- GET ${origin}/examples/NAME.json — a working spec per template and layout.
- GET ${origin}/spec.md — every field of every template.
- GET ${origin}/openapi.json — OpenAPI 3.1 description.

Bodies are capped at ${MAX_BODY / 1024} KiB. Renders are rate limited per IP; a 429 carries Retry-After. The API does not store or cache rendered cards. If the header is too large, use \`/v1/check\` for full metadata.

## Use

\`\`\`sh
curl -fsS ${origin}/examples/compare-pills.json > spec.json
curl -fsS ${origin}/v1/check -H 'content-type: application/json' --data-binary @spec.json
curl -fsS ${origin}/v1/render -H 'content-type: application/json' --data-binary @spec.json -o card.png -D -
curl -fsS '${origin}/v1/render?format=svg' -H 'content-type: application/json' \\
  -d '{"template":"compare","unit":"s","before":{"label":"old","value":42},"after":{"label":"new","value":20}}' -o card.svg
\`\`\`

Read \`warnings\` before you hand a card over. "unknown field, ignored" means a typo. "may not fit" means shorten the text. Then look at the image.

## Examples

${names.map((n) => `- [${n}](${origin}/examples/${n}.json)`).join("\n")}

## Reference

- [Spec reference](${origin}/spec.md)
- [Template catalog](${origin}/v1/templates)
- [OpenAPI](${origin}/openapi.json)
- [Source and CLI](https://github.com/oliynykmax/visualize)
`;
}

function openapi(origin: string) {
  const spec = { type: "object", required: ["template"], properties: { template: { type: "string", enum: Object.keys(catalog().templates) } }, additionalProperties: true, description: `See ${origin}/spec.md` };
  const errors = {
    description: "Invalid request or spec",
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            ok: { const: false },
            errors: { type: "array", items: { type: "object", properties: { card: { type: "integer" }, path: { type: "string" }, message: { type: "string" } }, required: ["message"] } },
          },
        },
      },
    },
  };
  const cardMeta = { type: "object", properties: { template: { type: "string" }, summary: {}, warnings: { type: "array", items: { type: "string" } } } };
  return {
    openapi: "3.1.0",
    info: { title: "visualize", version: "1", description: `JSON spec in, benchmark or change card out. Guide: ${origin}/llms.txt` },
    servers: [{ url: origin }],
    paths: {
      "/v1/check": {
        post: {
          summary: `Validate one spec or up to ${MAX_BATCH}`,
          requestBody: { required: true, content: { "application/json": { schema: { oneOf: [spec, { type: "array", items: spec, minItems: 1, maxItems: MAX_BATCH }] } } } },
          responses: {
            "200": { description: "Valid", content: { "application/json": { schema: { type: "object", properties: { ok: { const: true }, cards: { type: "array", items: cardMeta } } } } } },
            "400": errors,
            "413": errors,
            "422": errors,
          },
        },
      },
      "/v1/render": {
        post: {
          summary: "Render one spec",
          parameters: [
            { name: "format", in: "query", schema: { type: "string", enum: ["png", "svg"], default: "png" } },
            { name: "scale", in: "query", schema: { type: "number", minimum: MIN_SCALE, maximum: MAX_SCALE, default: DEFAULT_SCALE }, description: "PNG width is 1600 × scale" },
          ],
          requestBody: { required: true, content: { "application/json": { schema: spec } } },
          responses: {
            "200": {
              description: "The card",
              headers: { "Visualize-Card": { description: "JSON: template, summary, warnings, width, height", schema: { type: "string" } } },
              content: { "image/png": {}, "image/svg+xml": {} },
            },
            "400": errors,
            "413": errors,
            "422": errors,
            "429": { ...errors, description: "Rate limited or busy. See Retry-After." },
            "503": { ...errors, description: "The renderer is temporarily unavailable" },
          },
        },
      },
      "/v1/templates": { get: { summary: "Templates, layouts, metrics, accents, themes and example URLs", responses: { "200": { description: "Catalog" } } } },
      "/examples/{name}.json": {
        get: { summary: "An example spec", parameters: [{ name: "name", in: "path", required: true, schema: { type: "string", enum: Object.keys(EXAMPLES) } }], responses: { "200": { description: "Spec" }, "404": errors } },
      },
      "/spec.md": { get: { summary: "Field reference", responses: { "200": { description: "Markdown" } } } },
      "/llms.txt": { get: { summary: "Agent guide", responses: { "200": { description: "Markdown" } } } },
    },
  };
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const { pathname: path } = url;
  const method = request.method;
  if (method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (path === "/v1/check" || path === "/v1/render") {
    if (method !== "POST") throw new HttpError(405, [{ message: `${path} takes POST with a JSON body` }], { allow: "POST, OPTIONS" });
    return path === "/v1/check" ? check(request) : render(request, url, env);
  }
  if (method !== "GET" && method !== "HEAD") throw new HttpError(405, [{ message: `${path} takes GET` }], { allow: "GET, HEAD, OPTIONS" });
  const origin = url.origin;
  if (path === "/" || path === "/llms.txt") return text(llms(origin), "text/plain");
  if (path === "/spec.md") return text(spec, "text/markdown");
  if (path === "/openapi.json") return json(openapi(origin), 200, DOCS_CACHE);
  if (path === "/v1/templates") return json(templates(origin), 200, DOCS_CACHE);
  const example = /^\/examples\/([\w-]+)\.json$/.exec(path)?.[1];
  if (example && Object.hasOwn(EXAMPLES, example)) return json(EXAMPLES[example], 200, DOCS_CACHE);
  throw new HttpError(404, [{ message: `no route ${path}. See ${origin}/llms.txt` }]);
}

export default {
  async fetch(request, env): Promise<Response> {
    try {
      return await route(request, env);
    } catch (e) {
      return errorResponse(e);
    }
  },
} satisfies ExportedHandler<Env>;
