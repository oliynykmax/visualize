import { TEMPLATES } from "./templates";
import { METRIC_KINDS, metric } from "./metrics";
import { ACCENTS } from "./theme";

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
