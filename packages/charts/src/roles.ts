/* Which way a chart reads its rows (ADR-0085). Inside, a series has a place
   channel (x) and value channels (y). Where a y axis says `value`, the rows
   stand along y: the y axis takes the role "x", the x axis the role "y", and
   a series' two axis ids change places. That happens here and nowhere else;
   what stands where on screen is an axis' `position`. */

import type { ChartScene } from "./scene";
import { forget } from "./sceneConfig";
import type { AxisOrientation, SeriesConfig } from "./types";

export const otherWay = (o: AxisOrientation): AxisOrientation => (o === "x" ? "y" : "x");

/** An orientation as the caller wrote it, from its role - and back. */
export const asSeen = (s: ChartScene, o: AxisOrientation): AxisOrientation => (s.turned ? otherWay(o) : o);

/** A series with its two axis ids exchanged. */
export const swapSeries = <C extends { xAxisId: string; yAxisId: string }>(config: C): C => ({
  ...config,
  xAxisId: config.yAxisId,
  yAxisId: config.xAxisId,
});

const swapOriented = <C extends { orientation: AxisOrientation }>(config: C): C => ({
  ...config,
  orientation: otherWay(config.orientation),
});

/** A series' config in its roles, from the caller's - and back. */
export const turnSeries = <C extends { xAxisId: string; yAxisId: string }>(s: ChartScene, config: C): C =>
  s.turned ? swapSeries(config) : config;

/** As `turnSeries`, for an axis or a limit. */
export const turnOriented = <C extends { orientation: AxisOrientation }>(s: ChartScene, config: C): C =>
  s.turned ? swapOriented(config) : config;

/** Is this kind drawn on the chart as it stands? A turned one has bars alone. */
export const stands = (s: ChartScene, config: SeriesConfig): boolean => !s.turned || config.kind === "bar";

/** After an axis came, changed or went: where the chart turned, everything
    registered changes its role and is read anew. */
export function readRoles(s: ChartScene): void {
  const turned = [...s.axes.values()].some(({ config }) => config.readsRows === true);
  if (turned === s.turned) return;
  s.turned = turned;
  for (const entry of s.axes.values()) entry.config = swapOriented(entry.config);
  for (const entry of s.limits.values()) entry.config = swapOriented(entry.config);
  for (const entry of s.series.values()) {
    entry.config = swapSeries(entry.config);
    forget(entry);
  }
  s.categories.clear();
  s.dated.clear();
  s.hysteresis.clear();
  s.materialsDirty = true;
}
