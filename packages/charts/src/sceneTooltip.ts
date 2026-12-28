/* What the tooltip says and where it stands: a row per hit with its value and
   chip, a box's numbers and outliers, and the tooltip's position. Functions
   over the scene. */

import { paintColor, paintHatch, withVerdict } from "./barPaint";
import { formatValue } from "./format";
import type { Hatch } from "./marks";
import { BOX_KEYS } from "./materialize";
import type { ChartScene } from "./scene";
import { colorFor, legendMark, matrixHatch } from "./sceneColors";
import { type SeriesEntry, type Candidate, type LegendMark, type TooltipRow } from "./sceneModel";
import { formatY } from "./sceneSpeech";
import { type ResolvedTheme } from "./theme";
import type { TooltipPoint } from "./types";
import { MINUTE } from "./workingTime";











/** A box's rows top to bottom as drawn: its further numbers with the median
    between the quartiles. */
export const BOX_ROWS = [...BOX_KEYS.slice(0, 2), "median", ...BOX_KEYS.slice(2)] as const;

/** A box's tooltip and table write this many outliers, and count the rest. */
export const OUTLIERS_SHOWN = 5;

/** How finely a time axis' header writes this hit: with the seconds where a
    neighbour lies less than a minute from it, with the milliseconds where less
    than a second - readings would otherwise share one header. A property of the
    data where the pointer is, not of the tick step, which never goes below a
    minute. */
export function headPrecision(hit: Candidate): boolean | "ms" {
  const mat = hit.entry.materialized;
  if (mat === null) return false;
  const at = mat.x[hit.index] as number;
  let near = Number.POSITIVE_INFINITY;
  for (const i of [hit.index - 1, hit.index + 1]) {
    const d = Math.abs((mat.x[i] as number) - at); // NaN beyond an end, which compares false
    if (d > 0 && d < near) near = d;
  }
  return near < 1000 ? "ms" : near < MINUTE;
}

/** What the built-in tooltip writes for one hit. A state has a name and no
    meaningful number; a cell has a number that is not its y position, and so
    no y axis' format; every other value is read against its y axis and
    written in its format. A series' own `format` comes before either. */
export function tooltipRow(s: ChartScene, k: Candidate, headerXAxisId: string): TooltipRow {
  const config = k.entry.config;
  const label = k.segment?.label;
  const written = formatY(s, k.entry, k.level ?? k.yValue);
  // A series with a baseline of its own reads "baseline – value", as its table does.
  const edges = k.baseline === undefined ? written : `${formatY(s, k.entry, k.baseline)} – ${written}`;
  const value = label !== undefined && label !== "" ? label : withVerdict(s, k.entry, k.index, edges);
  const ownX = config.xAxisId === headerXAxisId ? "" : s.xLabel(config.xAxisId, k.xValue);
  // A cell in a named row says which: its level alone would not.
  const named = config.kind === "matrix" && s.categoriesAt("y", config.yAxisId) !== undefined;
  const row = named ? (s.findAxis("y", config.yAxisId)?.format(k.yValue) ?? "") : "";
  const x = [ownX, row].filter((part) => part !== "").join(", ");
  // A reading the box does not have is no row.
  const box = k.box === undefined ? null : boxParts(s, k.entry, { ...k.box, median: k.yValue }).filter((p) => p.value !== "");
  return { at: k.py, value, x, chip: s.theme?.forced === true ? tooltipChip(s, k, s.theme) : null, box };
}

/** A box's readings top to bottom as drawn: the five, then mean,
    notch, n and outliers - each only where the series has it. One list for
    the tooltip's rows and the table's columns; without numbers (a table
    row with no box) every value is empty, and so is one not given. */
export function boxParts(
  s: ChartScene,
  entry: SeriesEntry,
  v: (NonNullable<TooltipPoint["box"]> & { median: number }) | null,
): { label: string; value: string }[] {
  const w = s.wording;
  const channels = entry.materialized?.box ?? null;
  const y = (n: number | undefined) => (n === undefined || !Number.isFinite(n) ? "" : formatY(s, entry, n));
  const parts = BOX_ROWS.map((key) => ({ label: w[key], value: y(v?.[key]) }));
  if (channels?.mean != null) parts.push({ label: w.mean, value: y(v?.mean) });
  if (channels?.notchLower != null) {
    const lower = y(v?.notchLower);
    const upper = y(v?.notchUpper);
    parts.push({ label: w.notch, value: lower === "" || upper === "" ? "" : `${lower} – ${upper}` });
  }
  if (channels?.count != null) {
    const n = v?.count;
    parts.push({ label: w.count, value: n === undefined || !Number.isFinite(n) ? "" : formatValue(n, s.wording.locale) });
  }
  if (channels?.outliers != null) {
    const list = v?.outliers ?? [];
    parts.push({ label: w.outliers, value: list.length > 0 ? outlierText(s, entry, list) : "" });
  }
  return parts;
}

/** A box's outliers top to bottom as drawn, the first five written out. */
export function outlierText(s: ChartScene, entry: SeriesEntry, outliers: readonly number[]): string {
  const sorted = [...outliers].sort((a, b) => b - a);
  const more = Math.max(0, sorted.length - OUTLIERS_SHOWN);
  const count = (n: number) => formatValue(n, s.wording.locale);
  return s.wording.outlierList(sorted.slice(0, OUTLIERS_SHOWN).map((v) => formatY(s, entry, v)), more, {
    total: count(sorted.length),
    more: count(more),
  });
}

/** A hit's chip drawn as its legend entry is: a band's state and a cell's
    step by their hatch, every other series by its marks. */
export function tooltipChip(s: ChartScene, k: Candidate, theme: ResolvedTheme): { color: string; mark: LegendMark } | null {
  const config = k.entry.config;
  const swatch = (hatch: Hatch) => ({
    color: theme.colorText,
    mark: { dash: null, marker: null, swatches: [{ color: theme.colorText, hatch }], ground: theme.colorBg },
  });
  if (config.kind === "state") return swatch(s.stateHatches().get(k.segment?.label ?? "") ?? "none");
  if (config.kind === "matrix") return swatch(matrixHatch(config.coloring, k.entry.buckets?.[k.index] ?? 0));
  const mark = legendMark(s, k.entry, theme);
  if (mark === null) return null;
  const paintIndex = k.entry.paint?.of[k.index] ?? 0;
  if (paintIndex === 0) return { color: colorFor(s, k.entry), mark };
  // A bar with a paint of its own wears that bar's colour and hatch.
  const color = paintColor(s, k.entry, paintIndex);
  return { color, mark: { ...mark, swatches: [{ color, hatch: paintHatch(s, k.entry, paintIndex) }] } };
}

/** Hides what of the built-in tooltip does not fit into the chart: series
    first, those farthest from the pointer before the others, then the limits,
    then the total, and last the nearest series' further rows from the bottom.
    Hidden series and rows are counted in a line of their own. */
function fitRows(s: ChartScene, el: HTMLElement, pointer: number): void {
  const more = el.querySelector<HTMLElement>(".uc-tooltip-more");
  if (more === null) return; // a tooltip of the caller's own
  const rows = [...el.querySelectorAll<HTMLElement>("[data-point]")];
  const limits = [...el.querySelectorAll<HTMLElement>("[data-limit]")];
  const totals = [...el.querySelectorAll<HTMLElement>("[data-total]")];
  for (const row of [...rows, ...limits, ...totals]) row.hidden = false;
  more.hidden = true;
  if (el.offsetHeight <= s.cssHeight) return;
  const far = s.hoverRows.map((row, i) => [Math.abs(row.at - pointer), i] as const).sort((a, b) => b[0] - a[0]);
  const nearest = String(far.pop()?.[1]);
  const further = far.map(([, i]) => rows.filter((row) => row.dataset.point === String(i)));
  const own = rows.filter((row) => row.dataset.point === nearest).slice(1).reverse();
  const count = (n: number) => s.wording.moreRows(n, formatValue(n, s.wording.locale));
  // Measured with the line there, at its widest.
  more.textContent = count(far.length + own.length);
  more.hidden = false;
  // Read once, then counted: hiding a row and measuring again would lay the page out for every row.
  let height = el.offsetHeight;
  const gap = more.parentElement === null ? 0 : parseFloat(getComputedStyle(more.parentElement).rowGap) || 0;
  // A row is `display: contents`: its height is its tallest cell's.
  const tall = new Map([...rows, ...limits, ...totals].map((row) => [row, gap + Math.max(0, ...Array.from(row.children, (c) => (c as HTMLElement).offsetHeight))]));
  let n = 0;
  // Each step hides one thing; `counted` says whether the line names it.
  const steps = [
    ...further.map((group) => ({ group, counted: true })),
    ...[...limits.reverse(), ...totals].map((row) => ({ group: [row], counted: false })),
    ...own.map((row) => ({ group: [row], counted: true })),
  ];
  for (const { group, counted } of steps) {
    if (height <= s.cssHeight) break;
    for (const row of group) {
      row.hidden = true;
      height -= tall.get(row) as number;
    }
    if (counted) n++;
  }
  more.textContent = count(n);
  more.hidden = n === 0;
}

/** The stretch the crosshair and the markers take up along the place. */
function span(at: number, markers: readonly number[]): [number, number] {
  return [Math.min(at, ...markers), Math.max(at, ...markers)];
}

/** 12 px to the right of the crosshair and of every marker - grouped bars
    mark beside it -, flipping at the right edge, clamped vertically. */
export function positionTooltip(s: ChartScene): void {
  const el = s.tooltipEl;
  if (el === null) return;
  const hover = s.hover;
  if (hover === null) {
    el.style.opacity = "0";
    return;
  }
  fitRows(s, el, s.turned ? hover.mouseX : hover.mouseY);
  const width = el.offsetWidth;
  const height = el.offsetHeight;
  if (s.turned) {
    // The same, turned: 12 px under the crosshair, flipping at the bottom.
    const left = Math.min(Math.max(hover.mouseX - width / 2, 0), Math.max(0, s.cssWidth - width));
    const [low, high] = span(hover.hit.yPx, hover.marker.map((m) => m.y));
    let top = high + 12;
    if (top + height > s.cssHeight) top = Math.max(0, low - 12 - height);
    el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    el.style.opacity = "1";
    return;
  }
  const [low, high] = span(hover.hit.xPx, hover.marker.map((m) => m.x));
  let x = high + 12;
  if (x + width > s.cssWidth) x = low - 12 - width;
  if (x < 0) x = 0;
  let y = hover.mouseY - height / 2;
  y = Math.min(Math.max(y, 0), Math.max(0, s.cssHeight - height));
  el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  el.style.opacity = "1";
}
