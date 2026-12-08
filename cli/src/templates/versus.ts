import { change, num, ratio, round, type Change, type Metric } from "../metrics";
import type { Frame, Reader } from "../spec";
import { ACCENTS, alpha, mix } from "../theme";
import { INNER_W, MONO, div, rich, span, type Body } from "../ui";

type Side = { label: string; accent?: string };
type Row = { label: string; note?: string; tag?: string; before: number; after: number; change: Change };
type Highlights = { title?: string; items: { value: string; label: string }[] };

export type Versus = {
  before: Side;
  after: Side;
  rows: Row[];
  unit?: string;
  metric: Metric;
  highlights?: Highlights;
};

function side(r: Reader): Side {
  return { label: r.get("label").text(14), accent: r.get("accent").accent() };
}

export function parse(r: Reader): Versus {
  const metric = r.metric();
  const rows = r.get("rows").list(1, 6).map((row) => {
    const before = row.get("before").pos();
    const after = row.get("after").pos();
    return {
      label: row.get("label").text(22),
      note: row.get("note").optText(18),
      tag: row.get("tag").optText(5),
      before,
      after,
      change: change(before, after, metric.better),
    };
  });
  let highlights: Highlights | undefined;
  if (r.has("highlights")) {
    const h = r.get("highlights");
    highlights = {
      title: h.get("title").optText(60),
      items: h.get("items").list(1, 4).map((i) => ({ value: i.get("value").text(8), label: i.get("label").text(30) })),
    };
  }
  return { before: side(r.get("before")), after: side(r.get("after")), rows, unit: r.get("unit").optText(8), metric, highlights };
}

export function defaultTitle(m: Versus): string {
  return `~${m.before.label}~ → *${m.after.label}*`;
}

export function summary(m: Versus) {
  return m.rows.map((row) => ({ label: row.label, ratio: round(row.change.ratio), direction: row.change.direction }));
}

const PAD = 28;
const LABEL_W = 320;
const RATIO_W = 170;
const BORDER = 2;
const AXIS = 2;
const HALF = (INNER_W - 2 * (PAD + BORDER) - LABEL_W - RATIO_W - AXIS) / 2;
const GAP = 6;
const VALUE_SIZE = 28;
const RATIO_SIZE = 50;

export function render(m: Versus, f: Frame): Body {
  const t = f.theme;
  const left = m.before.accent ?? (f.accent === ACCENTS.pink ? ACCENTS.orange : ACCENTS.pink);
  const right = m.after.accent ?? f.accent;
  const unit = m.unit ? " " + m.unit : "";
  const text = (v: number) => num(v) + unit;
  const valueW = Math.max(...m.rows.flatMap((r) => [text(r.before), text(r.after)]).map((s) => s.length * VALUE_SIZE * 0.6 + 16 + GAP));
  const barMax = Math.max(60, HALF - valueW);
  const max = Math.max(...m.rows.flatMap((r) => [r.before, r.after]));
  const len = (v: number) => Math.max(8, Math.round((barMax * v) / max));
  const thick = m.rows.length > 4 ? 28 : 36;
  const axis = `${((100 * (BORDER + PAD + LABEL_W + HALF + AXIS / 2)) / INNER_W).toFixed(2)}%`;
  const line = div({ width: AXIS, flexShrink: 0, backgroundColor: alpha(t.fg, 0.5) });

  const header = div(
    { height: 54, flexShrink: 0 },
    div({ width: LABEL_W + HALF, flexShrink: 0, justifyContent: "flex-end", alignItems: "flex-end" }, span({ fontSize: 36, fontWeight: 800, color: left, letterSpacing: -1, marginRight: 22, marginBottom: 6 }, m.before.label)),
    line,
    div({ width: HALF + RATIO_W, flexShrink: 0, alignItems: "flex-end" }, span({ fontSize: 36, fontWeight: 800, color: right, letterSpacing: -1, marginLeft: 22, marginBottom: 6 }, m.after.label)),
  );

  const rows = m.rows.map((row, i) => {
    const shown = ratio(row.change.ratio);
    return div(
      { flexGrow: 1, alignItems: "stretch", borderTop: i ? `1px solid ${t.rule}` : "none" },
      div(
        { width: LABEL_W, flexShrink: 0, flexDirection: "column", justifyContent: "center" },
        span({ fontSize: 27, fontWeight: 700, letterSpacing: -0.5 }, row.label),
        (row.note || row.tag) &&
          div(
            { alignItems: "center", marginTop: 4, gap: 10 },
            row.note && span({ fontSize: 16, fontWeight: 600, letterSpacing: 2.6, color: t.muted, textTransform: "uppercase" }, row.note),
            row.tag &&
              span(
                { fontFamily: MONO, fontSize: 13, fontWeight: 700, color: t.muted, padding: "2px 8px", borderRadius: 6, backgroundColor: t.panel, border: `1px solid ${t.rule}` },
                row.tag.toUpperCase(),
              ),
          ),
      ),
      div(
        { width: HALF, flexShrink: 0, justifyContent: "flex-end", alignItems: "center" },
        span({ fontSize: VALUE_SIZE, fontWeight: 600, color: mix(left, t.fg, 0.25), marginRight: 16 }, text(row.before)),
        div({ width: len(row.before), flexShrink: 0, height: thick, borderRadius: 5, backgroundColor: left, marginRight: GAP }),
      ),
      line,
      div(
        { width: HALF, flexShrink: 0, alignItems: "center", position: "relative" },
        div({ position: "absolute", left: GAP, width: len(row.before), height: thick, borderRadius: 5, backgroundColor: alpha(t.fg, 0.06) }),
        div({ width: len(row.after), flexShrink: 0, height: thick, borderRadius: 5, backgroundColor: right, marginLeft: GAP }),
        span({ fontSize: VALUE_SIZE, fontWeight: 600, color: t.fg, marginLeft: 16 }, text(row.after)),
      ),
      div(
        { width: RATIO_W, flexShrink: 0, flexDirection: "column", alignItems: "flex-end", justifyContent: "center" },
        span({ fontSize: Math.min(RATIO_SIZE, Math.floor(RATIO_W / (shown.length * 0.62))), fontWeight: 800, letterSpacing: -1.6, lineHeight: 1, color: row.change.direction === "improved" ? right : t.muted }, shown),
        row.change.direction !== "improved" && span({ fontSize: 16, fontWeight: 600, color: t.muted, marginTop: 2 }, m.metric.words[row.change.direction].ratio),
      ),
    );
  });

  const chart = div(
    {
      flexGrow: 1,
      flexDirection: "column",
      paddingLeft: PAD,
      paddingRight: PAD,
      borderRadius: 24,
      border: `${BORDER}px solid ${t.rule}`,
      backgroundImage: `linear-gradient(90deg, ${alpha(left, 0.11)} 0%, ${alpha(left, 0.07)} ${axis}, ${alpha(right, 0.07)} ${axis}, ${alpha(right, 0.13)} 100%)`,
    },
    header,
    div({ flexGrow: 1, flexDirection: "column" }, rows),
  );

  const h = m.highlights;
  const strip =
    h &&
    div(
      { flexDirection: "column", alignItems: "center", marginTop: 18, flexShrink: 0 },
      h.title && rich(h.title, { ...f, accent: right }, { fontSize: 30, fontWeight: 700, letterSpacing: -0.6, justifyContent: "center", marginBottom: 12 }),
      div(
        { gap: 18, width: INNER_W },
        h.items.map((item) =>
          div(
            { flex: 1, flexDirection: "column", padding: "14px 24px", borderRadius: 18, backgroundColor: t.panel, border: `2px solid ${t.rule}` },
            span({ fontSize: 40, fontWeight: 800, letterSpacing: -1.2, lineHeight: 1 }, item.value),
            span({ fontSize: 18, color: t.muted, marginTop: 6 }, item.label),
          ),
        ),
      ),
    );

  return { body: div({ flexDirection: "column", flexGrow: 1 }, chart, strip) };
}
