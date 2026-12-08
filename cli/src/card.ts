import { Reader, SpecError, readFrame } from "./spec.js";
import { TEMPLATES, type TemplateName } from "./templates/index.js";
import { frame, type Node } from "./ui.js";

export type Card = { template: TemplateName; node: Node; summary?: unknown; warnings: string[] };

export function prepare(spec: unknown): Card {
  const r = new Reader(spec, "");
  const template = r.get("template").oneOf(Object.keys(TEMPLATES) as TemplateName[]);
  const t = TEMPLATES[template];
  const f = readFrame(r);
  const model = t.parse(r);
  if (!f.title && t.defaultTitle) f.title = t.defaultTitle(model);
  const node = frame(f, t.render(model, f));
  return { template, node, summary: t.summary?.(model), warnings: [...r.ctx.warnings, ...r.unknownFields()] };
}

export function build(spec: unknown): Node {
  return prepare(spec).node;
}

export { SpecError };
