import { TEMPLATES } from "./templates/index.js";
import { METRIC_KINDS, metric } from "./metrics.js";
import { ACCENTS } from "./theme.js";

export function catalog() {
  return {
    templates: {
      compare: { layouts: ["pills", "bar", "ring", "stack"], heroes: ["delta", "ratio", "percent"] },
      ...Object.fromEntries(Object.keys(TEMPLATES).filter((t) => t !== "compare").map((t) => [t, {}])),
    },
    metrics: Object.fromEntries(METRIC_KINDS.map((k) => [k, { better: metric(k).better, words: metric(k).words }])),
    accents: Object.keys(ACCENTS),
    themes: ["dark", "cream"],
  };
}
