import { change, num, ratio, round, type Change, type Metric } from "../metrics.js";
import type { Frame, Reader } from "../spec.js";
import { WIDTH, alpha, mix } from "../theme.js";
import { FRAME_BOTTOM, INNER_W, PAD_X, div, rich, span, type Body } from "../ui.js";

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
      label: row.get("label").text(19),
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

const LABEL_W = 290;
const RATIO_W = 290;
const AXIS = 2;
const HALF = (INNER_W - LABEL_W - RATIO_W - AXIS) / 2;
const GAP = 6;
const VALUE_SIZE = 28;
const RATIO_SIZE = 62;

export function render(m: Versus, f: Frame): Body {
  const t = f.theme;
  const left = m.before.accent ?? t.bad;
  const right = m.after.accent ?? f.accent;
  const unit = m.unit ? " " + m.unit : "";
  const text = (v: number) => num(v) + unit;
  const valueW = Math.max(...m.rows.flatMap((r) => [text(r.before), text(r.after)]).map((s) => s.length * VALUE_SIZE * 0.6 + 18 + GAP));
  const barMax = Math.max(60, HALF - valueW);
  const max = Math.max(...m.rows.flatMap((r) => [r.before, r.after]));
  const len = (v: number) => Math.max(8, Math.round((barMax * v) / max));
  const thick = m.rows.length > 4 ? 40 : 48;
  const line = div({ width: AXIS, flexShrink: 0, backgroundColor: alpha(t.fg, 0.6) });
  const shade = f.themeName === "dark" ? 0.2 : 0.12;

  const header = div(
    { height: 64, flexShrink: 0 },
    div({ width: LABEL_W + HALF, flexShrink: 0, justifyContent: "flex-end", alignItems: "center" }, span({ fontSize: 38, fontWeight: 800, color: left, letterSpacing: -1, marginRight: 30 }, m.before.label)),
    line,
    div({ width: HALF + RATIO_W, flexShrink: 0, alignItems: "center" }, span({ fontSize: 38, fontWeight: 800, color: right, letterSpacing: -1, marginLeft: 30 }, m.after.label)),
  );

  const rows = m.rows.map((row, i) => {
    const shown = ratio(row.change.ratio);
    const improved = row.change.direction === "improved";
    return div(
      { flexGrow: 1, alignItems: "stretch", borderTop: i ? `1px solid ${t.rule}` : "none" },
      div(
        { width: LABEL_W, flexShrink: 0, flexDirection: "column", justifyContent: "center" },
        span({ fontSize: 29, fontWeight: 700, letterSpacing: -0.6 }, row.label),
        (row.note || row.tag) &&
          div(
            { alignItems: "center", marginTop: 5, gap: 10 },
            row.note && span({ fontSize: 16, fontWeight: 600, letterSpacing: 2.6, color: t.muted, textTransform: "uppercase" }, row.note),
            row.tag &&
              span(
                { fontSize: 13, fontWeight: 800, letterSpacing: 1.2, color: t.muted, padding: "1px 8px", borderRadius: 6, backgroundColor: alpha(t.fg, 0.1) },
                row.tag.toUpperCase(),
              ),
          ),
      ),
      div(
        { width: HALF, flexShrink: 0, justifyContent: "flex-end", alignItems: "center" },
        span({ fontSize: VALUE_SIZE, fontWeight: 600, color: mix(left, t.fg, 0.15), marginRight: 18 }, text(row.before)),
        div({ width: len(row.before), flexShrink: 0, height: thick, borderRadius: 4, backgroundColor: left, marginRight: GAP }),
      ),
      line,
      div(
        { width: HALF, flexShrink: 0, alignItems: "center", position: "relative" },
        div({ position: "absolute", left: GAP, width: Math.max(len(row.before), len(row.after)), height: thick, borderRadius: 4, backgroundColor: alpha(t.fg, 0.05) }),
        div({ width: len(row.after), flexShrink: 0, height: thick, borderRadius: 4, backgroundColor: right, marginLeft: GAP }),
        span({ fontSize: VALUE_SIZE, fontWeight: 600, color: t.fg, marginLeft: 18 }, text(row.after)),
      ),
      div(
        { width: RATIO_W, flexShrink: 0, flexDirection: "column", alignItems: "flex-end", justifyContent: "center" },
        span({ fontSize: Math.min(RATIO_SIZE, Math.floor(RATIO_W / (shown.length * 0.62))), fontWeight: 800, letterSpacing: -2, lineHeight: 1, color: improved ? right : t.muted }, shown),
        !improved && span({ fontSize: 17, fontWeight: 600, color: t.muted, marginTop: 4 }, m.metric.words[row.change.direction].ratio),
      ),
    );
  });

  const h = m.highlights;
  const toBottom = FRAME_BOTTOM + (f.footnote || f.source ? 44 : 0);
  const band =
    h &&
    div(
      {
        flexDirection: "column",
        alignItems: "center",
        flexShrink: 0,
        marginTop: 20,
        marginLeft: -PAD_X,
        marginRight: -PAD_X,
        marginBottom: -toBottom,
        padding: `26px ${PAD_X}px ${toBottom}px`,
        backgroundColor: t.bg,
      },
      h.title && rich(h.title, { ...f, accent: right }, { fontSize: 34, fontWeight: 700, letterSpacing: -0.8, justifyContent: "center", marginBottom: 18 }),
      div(
        { gap: 20, width: INNER_W },
        h.items.map((item) =>
          div(
            { flex: 1, flexDirection: "column", padding: "16px 26px", borderRadius: 16, backgroundColor: alpha(t.fg, 0.04), border: `1px solid ${t.rule}` },
            span({ fontSize: 42, fontWeight: 800, letterSpacing: -1.2, lineHeight: 1, color: mix(t.fg, t.muted, 0.2) }, item.value),
            span({ fontSize: 18, color: t.muted, marginTop: 8 }, item.label),
          ),
        ),
      ),
    );

  const axis = `${((100 * (PAD_X + LABEL_W + HALF + AXIS / 2)) / WIDTH).toFixed(2)}%`;
  return {
    align: "center",
    tab: true,
    background: `linear-gradient(90deg, ${alpha(left, shade)} 0%, ${alpha(left, shade * 0.7)} ${axis}, ${alpha(right, shade * 0.7)} ${axis}, ${alpha(right, shade)} 100%)`,
    body: div(
      { flexDirection: "column", flexGrow: 1 },
      header,
      div({ flexGrow: 1, flexDirection: "column" }, rows),
      band,
    ),
  };
}
