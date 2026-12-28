/* The snapshots the HTML layer subscribes to: the layout (legend, limit
   labels, silhouette, data table) and the hover (tooltip rows, totals,
   limits), rebuilt when the scene says they changed. Functions over the
   scene. */

import type { ChartScene } from "./scene";
import { listenEscape } from "./sceneHit";
import { widthOf } from "./sceneConfig";
import { legendItems, limitLabels } from "./sceneColors";
import { lastEnd } from "./sceneDraw";
import { segmentEnd } from "./state";
import type { AxisLayout } from "./layout";
import { dataRange, rangeTexts, say, scheduleReadout, scheduleSummary } from "./sceneSpeech";
import { isHidden, zoomAxes } from "./sceneView";

/** Does a visible series have a point to show - a y that is no gap, and for
    a cell a value? A chart without one says so rather than draw an empty
    frame on [0, 1]. Stops at the first point found. */
function showsAPoint(s: ChartScene, inSpan = false): boolean {
  for (const entry of s.series.values()) {
    const mat = entry.materialized;
    if (mat === null || isHidden(s, entry.config)) continue;
    const domain = inSpan ? s.findAxis("x", entry.config.xAxisId)?.scale.domain : undefined;
    const [from, to] = domain === undefined ? [-Infinity, Infinity] : [Math.min(...domain), Math.max(...domain)];
    const { kind } = entry.config;
    // A bar, a box or a cell centred just outside still shows its half.
    const reach = ((entry.step ?? 0) / 2) * (kind === "matrix" ? 1 : widthOf(entry.config));
    let before = false;
    let after = false;
    for (let i = 0; i < mat.length; i++) {
      if (Number.isNaN(mat.y[i] as number) || (mat.w !== null && !Number.isFinite(mat.w[i] as number))) continue;
      const x = mat.x[i] as number;
      if (x >= from - reach && x <= to + reach) return true;
      // A state holds until the next reading: one from before the span is seen if it reaches into it.
      if (kind === "state" && x < from) {
        const xAxis = s.findAxis("x", entry.config.xAxisId) as AxisLayout;
        if (segmentEnd(mat.x, mat.length, i, lastEnd(s, entry, mat, xAxis)) > from) return true;
      }
      if (x < from) before = true;
      else after = true;
      // A course crosses a span that holds none of its readings.
      // shortcut: a gap inside such a span still counts as crossed.
      if (before && after && (kind === "line" || kind === "area")) return true;
    }
  }
  return false;
}

export function pushLayoutSnapshot(s: ChartScene): void {
  scheduleSummary(s);
  if (s.sayView) {
    s.sayView = false;
    const first = zoomAxes(s)[0];
    if (first !== undefined) {
      const span = s.wording.visibleRange(...rangeTexts(s, first.config.id, ...dataRange(s, first.config.id, first.layout.scale.domain)));
      // With a tooltip the point is read after it, once the keys rest.
      if (s.tooltip === null) say(s, span);
      else {
        s.spanToSay = span;
        scheduleReadout(s);
      }
    }
  }
  const empty = !showsAPoint(s);
  // Points there are, but none in the span a zoomed or a fixed x axis shows.
  const unseen = !empty && !showsAPoint(s, true);
  s.layoutSnapshot = {
    version: s.layoutSnapshot.version + 1,
    layout: s.layout,
    legend: s.legend,
    series: legendItems(s),
    limits: limitLabels(s),
    empty,
    unseen,
    loading: s.loading,
    // The silhouettes stand upright; a turned chart waits without one.
    silhouette: s.loading && empty ? ((s.turned ? undefined : s.seriesInOrder()[0]?.config.kind) ?? "none") : null,
    dataTable: s.dataTable,
  };
  for (const notify of s.layoutSubscribers) notify();
}

export function pushHoverSnapshot(s: ChartScene): void {
  listenEscape(s, s.hover !== null && s.tooltip !== null);
  s.hoverSnapshot = {
    version: s.hoverSnapshot.version + 1,
    hover: s.hover,
    tooltip: s.tooltip,
    xLabel: s.hoverXLabel,
    rows: s.hoverRows,
    totals: s.hoverTotals,
    limits: s.hoverLimits,
  };
  for (const notify of s.hoverSubscribers) notify();
}
