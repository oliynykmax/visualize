import type { Frame, Reader } from "../spec.js";
import type { Body } from "../ui.js";
import * as compare from "./compare.js";
import * as stats from "./stats.js";
import * as bars from "./bars.js";
import * as table from "./table.js";
import * as columns from "./columns.js";
import * as progress from "./progress.js";
import * as line from "./line.js";
import * as versus from "./versus.js";

export type Template<M> = {
  parse(r: Reader): M;
  render(m: M, f: Frame): Body;
  defaultTitle?(m: M): string;
  summary?(m: M): unknown;
};

const registry = { compare, stats, bars, table, columns, progress, line, versus };

export type TemplateName = keyof typeof registry;

export const TEMPLATES: Record<TemplateName, Template<any>> = registry;
