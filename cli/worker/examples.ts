// Wrangler's build step: bundle every examples/*.json into one module, so the Worker serves the same files the CLI does.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(import.meta.dir, "../../examples");
const all = Object.fromEntries(
  readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => [f.slice(0, -5), JSON.parse(readFileSync(join(dir, f), "utf8"))]),
);
const out = join(import.meta.dir, "examples.gen.json");
const json = JSON.stringify(all);
// Rewriting an unchanged file would retrigger wrangler dev's watcher forever.
if (!existsSync(out) || readFileSync(out, "utf8") !== json) writeFileSync(out, json);
