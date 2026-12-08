import { createHash, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { errorResponse, HttpError, render } from "./src/http";
import { toPng, toSvg } from "./src/render";

const credentials = process.env.CREDENTIALS_DIRECTORY;
const verifier = credentials && readFileSync(join(credentials, "render-token-sha256"), "utf8").trim();
if (!process.argv.includes("--local") && (typeof verifier !== "string" || !/^[0-9a-f]{64}$/.test(verifier))) {
  throw new Error("Missing render-token-sha256 systemd credential");
}
const expected = verifier ? Buffer.from(verifier, "hex") : undefined;
const port = Number(process.env.PORT ?? 8794);
let rendering = false;

Bun.serve({
  hostname: "127.0.0.1",
  port,
  maxRequestBodySize: 512 * 1024,
  idleTimeout: 15,
  async fetch(request) {
    try {
      if (expected) {
        const [scheme, token] = (request.headers.get("authorization") ?? "").split(" ", 2);
        const actual = createHash("sha256").update(token ?? "").digest();
        if (scheme !== "Bearer" || !timingSafeEqual(expected, actual)) throw new HttpError(401, [{ message: "unauthorized" }]);
      }
      if (request.method !== "POST") throw new HttpError(405, [{ message: "send a JSON spec with POST" }]);
      if (rendering) throw new HttpError(429, [{ message: "the renderer is busy, retry in a second" }], { "retry-after": "1" });
      rendering = true;
      try {
        return await render(request, { toPng, toSvg });
      } finally {
        rendering = false;
      }
    } catch (error) {
      return errorResponse(error);
    }
  },
});
