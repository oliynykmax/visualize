import { prepare, SpecError, type Card } from "./card.js";
import { HEIGHT, WIDTH } from "./theme.js";
import type { Node } from "./ui.js";

type Renderer = {
  toSvg(node: Node): Promise<string>;
  toPng(node: Node, scale: number): Promise<Uint8Array<ArrayBuffer>>;
};

export const MAX_BODY = 256 * 1024;
export const MAX_BATCH = 20;
export const DEFAULT_SCALE = 2;
export const MIN_SCALE = 1 / HEIGHT;
export const MAX_SCALE = 2;
const MAX_METADATA = 4096;
export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-expose-headers": "visualize-card, retry-after",
  "access-control-max-age": "86400",
};
export const DOCS_CACHE = { "cache-control": "public, max-age=300" };
export const NO_STORE = { "cache-control": "no-store" };

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly errors: { card?: number; path?: string; message: string }[],
    readonly headers: Record<string, string> = {},
  ) {
    super(errors[0]?.message);
  }
}

export function json(body: unknown, status = 200, headers: Record<string, string> = NO_STORE): Response {
  return new Response(JSON.stringify(body, null, 2) + "\n", {
    status,
    headers: { ...CORS, ...headers, "content-type": "application/json; charset=utf-8" },
  });
}

export function text(body: string, type: string): Response {
  return new Response(body, { headers: { ...CORS, ...DOCS_CACHE, "content-type": `${type}; charset=utf-8` } });
}

// Header values must be ASCII; escaping keeps the value valid JSON for JSON.parse.
function asciiJson(value: unknown): string {
  return JSON.stringify(value).replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

async function readSpec(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) throw tooLarge();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (request.body) {
    for await (const chunk of request.body) {
      size += chunk.byteLength;
      if (size > MAX_BODY) throw tooLarge();
      chunks.push(chunk);
    }
  }
  const body = new TextDecoder().decode(concat(chunks, size));
  if (!body.trim()) throw new HttpError(400, [{ message: "send the JSON spec as the request body" }]);
  try {
    return JSON.parse(body);
  } catch (e) {
    throw new HttpError(400, [{ message: `invalid JSON: ${(e as Error).message}` }]);
  }
}

export function tooLarge() {
  return new HttpError(413, [{ message: `the request body is over ${MAX_BODY / 1024} KiB` }]);
}

function concat(chunks: Uint8Array[], size: number): Uint8Array {
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

function validate(specs: unknown[]): Card[] {
  const cards: Card[] = [];
  const errors: { card: number; path: string; message: string }[] = [];
  specs.forEach((s, i) => {
    try {
      cards.push(prepare(s));
    } catch (e) {
      if (!(e instanceof SpecError)) throw e;
      errors.push({ card: i, path: e.path, message: e.detail });
    }
  });
  if (errors.length) throw new HttpError(422, errors);
  return cards;
}

function meta(card: Card) {
  return { template: card.template, ...(card.summary === undefined ? {} : { summary: card.summary }), warnings: card.warnings };
}

export async function check(request: Request): Promise<Response> {
  const spec = await readSpec(request);
  const specs = Array.isArray(spec) ? spec : [spec];
  if (!specs.length) throw new HttpError(422, [{ message: "the spec array is empty" }]);
  if (specs.length > MAX_BATCH) throw new HttpError(422, [{ message: `at most ${MAX_BATCH} specs per check, got ${specs.length}` }]);
  return json({ ok: true, cards: validate(specs).map(meta) });
}

export function renderOptions(url: URL) {
  const format = url.searchParams.get("format") ?? "png";
  if (format !== "png" && format !== "svg") throw new HttpError(400, [{ message: "format must be png or svg" }]);
  const scale = Number(url.searchParams.get("scale") ?? DEFAULT_SCALE);
  if (!(scale >= MIN_SCALE && scale <= MAX_SCALE)) throw new HttpError(400, [{ message: `scale must be at least 1/${HEIGHT} and at most ${MAX_SCALE}` }]);
  return { format, scale };
}

export async function render(request: Request, { toPng, toSvg }: Renderer): Promise<Response> {
  const { format, scale } = renderOptions(new URL(request.url));
  const spec = await readSpec(request);
  if (Array.isArray(spec)) throw new HttpError(400, [{ message: "render takes one spec per request. Send each card separately, or batch-validate with /v1/check" }]);
  const [card] = validate([spec]);
  const body = format === "svg" ? await toSvg(card.node) : await toPng(card.node, scale);
  let width = WIDTH;
  let height = HEIGHT;
  if (typeof body !== "string") {
    const png = new DataView(body.buffer, body.byteOffset, body.byteLength);
    width = png.getUint32(16);
    height = png.getUint32(20);
  }
  const metadata = asciiJson({ ...meta(card), width, height });
  return new Response(body, {
    headers: {
      ...CORS,
      ...NO_STORE,
      "content-type": format === "svg" ? "image/svg+xml" : "image/png",
      "visualize-card": metadata.length <= MAX_METADATA
        ? metadata
        : asciiJson({ template: card.template, width, height, warnings: ["Metadata exceeded the header limit. Use /v1/check for full metadata."] }),
    },
  });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) return json({ ok: false, errors: error.errors }, error.status, { ...NO_STORE, ...error.headers });
  console.error("Visualize request failed", error instanceof Error ? error.name : "UnknownError");
  return json({ ok: false, errors: [{ message: "internal error" }] }, 500);
}
