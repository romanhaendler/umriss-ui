/* A bar's own colour and verdict, where `Bar`'s `color` or `verdict` is a
   function of the row. Materialised as one small index per bar into the list of
   what the rows brought; the colours are resolved when they are drawn, so that
   a verdict follows the theme. A series without such a function has none. */

import { hatchFor, type Hatch } from "./marks";
import type { ChartScene } from "./scene";
import { colorFor, paint, paletteSlot } from "./sceneColors";
import type { SeriesEntry } from "./sceneModel";
import { FALLBACK_THEME } from "./theme";
import type { SeriesConfig } from "./types";

export interface RowPaint {
  color?: string;
  verdict?: "ok" | "warning" | "alarm";
}

export interface BarPaint {
  /** Per point of the series: the index into `list`. */
  of: Uint32Array;
  /** The first is empty: the series' own colour and no verdict. */
  list: readonly RowPaint[];
}

/** `rows` is the series' reading order (`SeriesEntry.rows`); the functions are
    handed the row's own index, as every accessor is. */
export function paintRows(
  config: SeriesConfig,
  data: readonly unknown[],
  rows: Uint32Array | null,
  n: number,
): BarPaint | null {
  if (config.kind !== "bar") return null;
  const { colorOfRow, verdictOfRow } = config;
  if (colorOfRow === undefined && verdictOfRow === undefined) return null;
  const of = new Uint32Array(n);
  const list: RowPaint[] = [{}];
  const known = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const r = rows === null ? i : (rows[i] as number);
    const color = colorOfRow?.(data[r], r);
    const said = verdictOfRow?.(data[r], r);
    // Loosely typed rows may bring any word; only the three are verdicts.
    const verdict = said === "ok" || said === "warning" || said === "alarm" ? said : undefined;
    if (color === undefined && verdict === undefined) continue;
    const key = `${verdict ?? ""} ${color ?? ""}`;
    let k = known.get(key);
    if (k === undefined) {
      k = list.push({ color, verdict }) - 1;
      known.set(key, k);
    }
    of[i] = k;
  }
  return { of, list };
}

/** The colour of the bars with paint `k`: the row's `color`, else the series'
    `color`, else the row's verdict, else the series' own colour. */
export function paintColor(s: ChartScene, entry: SeriesEntry, k: number): string {
  const own = entry.paint?.list[k];
  if (own?.color !== undefined) return paint(s, own.color);
  if (own?.verdict !== undefined && entry.config.color === undefined) {
    const theme = s.theme ?? FALLBACK_THEME;
    return own.verdict === "alarm" ? theme.colorAlarm : own.verdict === "warning" ? theme.colorWarning : theme.colorOk;
  }
  return colorFor(s, entry);
}

/** The colour of the mark at point `index`: the series' colour for every series
    that does not paint by row. */
export const colorAt = (s: ChartScene, entry: SeriesEntry, index: number): string =>
  paintColor(s, entry, entry.paint?.of[index] ?? 0);

/* Hatches past the series' own, never that one: a verdict always takes the
   same step, so it looks alike in every series of one palette place. */
const VERDICT_STEP = { ok: 1, warning: 2, alarm: 3 } as const;
const COLOR_STEPS = [4, 5, 1, 2, 3] as const;

/** The hatch of the bars with paint `k` under encoding by marks. */
export function paintHatch(s: ChartScene, entry: SeriesEntry, k: number): Hatch {
  const slot = paletteSlot(s, entry);
  const own = entry.paint?.list[k];
  if (own?.verdict !== undefined) return hatchFor(slot + VERDICT_STEP[own.verdict]);
  if (own?.color === undefined) return hatchFor(slot);
  const before = (entry.paint as BarPaint).list.slice(0, k).filter((p) => p.color !== undefined && p.verdict === undefined);
  return hatchFor(slot + (COLOR_STEPS[before.length % COLOR_STEPS.length] as number));
}

/** A value as text, with the verdict of its bar in words where its row has
    one: colour alone does not say it. */
export function withVerdict(s: ChartScene, entry: SeriesEntry, index: number, value: string): string {
  const verdict = entry.paint?.list[entry.paint.of[index] ?? 0]?.verdict;
  if (verdict === undefined) return value;
  const w = s.wording;
  return `${value}, ${verdict === "alarm" ? w.verdictAlarm : verdict === "warning" ? w.verdictWarning : w.verdictOk}`;
}
