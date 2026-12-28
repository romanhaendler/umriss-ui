/* <Legend> - the legend.
   Hovering an entry highlights the series it belongs to; the remaining series
   are drawn on the series layer at 0.25 alpha. This is not a mousemove path,
   which is why a redraw of the series layer is explicitly allowed here.

   A click hides and shows the series through the chart's view (ADR-0047):
   every entry of a named series is a button. A series without a name cannot
   be hidden, so its entry stays text - a button that changes nothing is worse
   than none. */

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useLayoutPart } from "./useLayoutPart";
import { useChartScene, useLegend } from "./context";
import { DataKey } from "./DataTable";
import { hatchLines, markerPath, type Hatch, type MarkerShape } from "./marks";
import { BAR_WIDTH } from "./colourBar";
import type { ChartScene, LegendBar, LegendMark } from "./scene";
import type { Rect } from "./types";
import { warnOnce } from "./dev";

/** The props of `Legend`. */
export interface LegendProps {
  /** Which side of the plot area the legend stands on. `"left"` and `"right"` set the entries in a column beside
      the plot, as wide as the longest name up to a quarter of the chart, scrolling where they do not fit; in a
      chart narrower than 480 px they stand above the plot, as `"top"`.
      @default "top" */
  placement?: "top" | "bottom" | "left" | "right";
}

/** The chart width below which a side legend would squeeze the plot, so it stands above it. */
const SIDE_MIN_WIDTH = 480;

function LegendInner({ scene, placement: asked }: { scene: ChartScene; placement: NonNullable<LegendProps["placement"]> }): ReactNode {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [narrow, setNarrow] = useState(false);
  const side = asked === "left" || asked === "right";
  // The chart's width, not the plot's: the plot's own width depends on where the legend stands.
  useLayoutEffect(() => {
    const root = el?.closest<HTMLElement>(".uc-root");
    if (!side || !root) return;
    const read = (width: number): void => setNarrow(width < SIDE_MIN_WIDTH);
    read(root.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry !== undefined) read(entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [el, side]);
  const placement = side && narrow ? "top" : asked;
  useLegend("Legend", { placement });
  /** The entry clicked first and the hidden series before that click. */
  const first = useRef<{ id: string; hidden: readonly string[] } | null>(null);
  const snapshot = useLayoutPart(scene, (s) => ({
    series: s.series,
    dataTable: s.dataTable,
    empty: s.empty,
    loading: s.loading,
    laidOut: s.layout.plot.width > 0 && s.layout.plot.height > 0,
  }));
  const table = snapshot.dataTable;
  if (snapshot.series.length === 0 && table === null) return null;
  // Under "No data" the entries name nothing to read; but where series are hidden, the legend is how they come back.
  const { laidOut } = snapshot;
  // An open data table is closed by the key that stands here.
  if (laidOut && snapshot.empty && !snapshot.loading && table?.open !== true && !snapshot.series.some((item) => item.hidden)) return null;
  return (
    <div ref={setEl} className={`uc-legend uc-legend-${placement}`}>
      {snapshot.series.map((item) => {
        const shared = {
          className: "uc-legend-item",
          "data-hidden": item.hidden ? "" : undefined,
          "data-bar": item.bar === null ? undefined : "",
          onPointerEnter: () => scene.setHighlight(item.seriesIds),
          onPointerLeave: () => scene.setHighlight(null),
        };
        const content = (
          <>
            {item.bar !== null ? (
              <>
                {item.name}
                <span className="uc-sr"> {item.bar.range}</span>
                <ColourBar bar={item.bar} mark={item.mark} />
              </>
            ) : (
              <>
                {item.mark === null ? (
                  <span className="uc-legend-chip" style={{ background: item.color }} />
                ) : (
                  <MarkChip color={item.color} mark={item.mark} />
                )}
                {item.name}
              </>
            )}
          </>
        );
        if (item.names.length === 0) {
          warnOnce("unnamed-hidden", "A legend entry of a series without a name cannot hide it: a series is hidden by its name. Give the series a `name`.");
        }
        return item.names.length === 0 ? (
          <span key={item.id} {...shared}>
            {content}
          </span>
        ) : (
          <button
            key={item.id}
            type="button"
            aria-pressed={!item.hidden}
            onClick={(e) => {
              const before = first.current;
              if (e.detail >= 2 && before?.id === item.id) return scene.showOnlyNames(item.names, before.hidden);
              first.current = { id: item.id, hidden: scene.hiddenNames() };
              if (e.altKey) scene.showOnlyNames(item.names);
              else scene.toggleNames(item.names);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !e.shiftKey) return;
              e.preventDefault(); // or the button clicks as well
              scene.showOnlyNames(item.names);
            }}
            {...shared}
          >
            {content}
          </button>
        );
      })}
      {/* The data table's key stands at the legend's end: the legend is where a reader looks for what the colours mean,
          and the table is the other answer to that question. */}
      {table !== null && <DataKey scene={scene} state={table} />}
    </div>
  );
}

/* ---------------- The chip under encoding by marks ----------------

   The canvas tells series apart by dash, marker and hatch as well as colour,
   so the chip has to show the same - drawn from the
   same numbers (marks.ts), as SVG, so that it stays as crisp as the text. */

const CHIP_HATCH = 3;

/** A length of the legend, given in px at the root's usual 16, growing with the reader's type. */
const rem = (px: number): string => `${px / 16}rem`;

export function MarkChip({ color, mark }: { color: string; mark: LegendMark }): ReactNode {
  const area = mark.dash !== null ? mark.swatches?.[0] : undefined;
  if (area !== undefined) {
    // An area: its faint fill hatched in its own colour, its dashed outline
    // along the top - as the plot draws it.
    return (
      <svg className="uc-legend-mark" width={rem(18)} height={rem(10)} viewBox="0 0 18 10" aria-hidden="true">
        <rect y={3} width={18} height={7} fill={area.color} fillOpacity={area.opacity} />
        <path d={linesD({ x: 0, y: 3, width: 18, height: 7 }, area.hatch)} stroke={area.color} strokeWidth={1} />
        <line
          x1={1}
          y1={3}
          x2={17}
          y2={3}
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeDasharray={mark.dash !== null && mark.dash.length > 0 ? mark.dash.join(" ") : undefined}
        />
      </svg>
    );
  }
  if (mark.swatches !== null) {
    const w = mark.swatches.length === 1 ? 10 : 8;
    const width = w * mark.swatches.length;
    return (
      <svg className="uc-legend-mark" width={rem(width)} height={rem(10)} viewBox={`0 0 ${width} 10`} aria-hidden="true">
        {mark.swatches.map((swatch, k) => (
          // A nested svg clips its hatch to its own swatch.
          <svg key={k} x={k * w} y={0} width={w} height={10}>
            <rect width={w} height={10} fill={swatch.color} />
            <path d={linesD({ x: 0, y: 0, width: w, height: 10 }, swatch.hatch)} stroke={mark.ground} strokeWidth={1} />
          </svg>
        ))}
      </svg>
    );
  }
  return (
    <svg className="uc-legend-mark" width={rem(18)} height={rem(10)} viewBox="0 0 18 10" aria-hidden="true">
      {mark.dash !== null && (
        <line
          x1={1}
          y1={5}
          x2={17}
          y2={5}
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeDasharray={mark.dash.length > 0 ? mark.dash.join(" ") : undefined}
        />
      )}
      {mark.marker !== null && <path d={markerD(mark.marker, 9, 5, 3)} fill={color} />}
    </svg>
  );
}

/* ---------------- The colour bar of a gradient-coloured matrix ----------------

   Boxes with a background colour and text nodes, the parts the picture paints. Under encoding by marks each step
   also carries its hatch, drawn over the box in the ground colour. The values stand under the edges they name;
   the entry's accessible name carries the range instead. */

const BAR_HATCH_H = 10;

function ColourBar({ bar, mark }: { bar: LegendBar; mark: LegendMark | null }): ReactNode {
  const stepWidth = BAR_WIDTH / bar.colors.length;
  return (
    <span className="uc-legend-bar" aria-hidden="true" style={{ width: rem(BAR_WIDTH) }}>
      <span className="uc-legend-steps">
        {bar.colors.map((color, k) => {
          const swatch = mark?.swatches?.[k];
          return (
            <span key={k} className="uc-legend-step" style={{ background: color }}>
              {swatch !== undefined && mark !== null && (
                <svg className="uc-legend-mark" width="100%" height="100%" viewBox={`0 0 ${stepWidth} ${BAR_HATCH_H}`} preserveAspectRatio="none">
                  <rect width={stepWidth} height={BAR_HATCH_H} fill={swatch.color} />
                  <path d={linesD({ x: 0, y: 0, width: stepWidth, height: BAR_HATCH_H }, swatch.hatch)} stroke={mark.ground} strokeWidth={1} />
                </svg>
              )}
            </span>
          );
        })}
      </span>
      <span className="uc-legend-values">
        {bar.edges.map((edge) => (
          <span
            key={edge.at}
            className="uc-legend-edge"
            data-end={edge.at === 0 ? "start" : edge.at === 1 ? "end" : undefined}
            style={{ left: `${edge.at * 100}%` }}
          >
            {edge.text}
          </span>
        ))}
      </span>
    </span>
  );
}

function linesD(box: Rect, hatch: Hatch): string {
  const flat = hatchLines(box, hatch, CHIP_HATCH);
  let d = "";
  for (let i = 0; i < flat.length; i += 4) d += `M${flat[i]} ${flat[i + 1]}L${flat[i + 2]} ${flat[i + 3]}`;
  return d;
}

function markerD(shape: MarkerShape, cx: number, cy: number, r: number): string {
  let d = "";
  markerPath(
    {
      moveTo: (x, y) => (d += `M${x} ${y}`),
      lineTo: (x, y) => (d += `L${x} ${y}`),
      // Only ever a whole circle: two half arcs, as SVG has no full one.
      arc: (x, y, radius) => (d += `M${x - radius} ${y}A${radius} ${radius} 0 1 0 ${x + radius} ${y}A${radius} ${radius} 0 1 0 ${x - radius} ${y}`),
      closePath: () => (d += "Z"),
    },
    shape,
    cx,
    cy,
    r,
  );
  return d;
}

/** The legend of a chart: one entry per series, or per state of a state band.
    Hovering an entry highlights its series; a click hides and shows it, a
    state's entry the whole band - through the chart's view. A double click,
    Alt+click or Shift+Enter shows only it, or all where it is the only one
    visible. Nothing hides every series: what would shows all, and the live
    region says so. */
export function Legend({ placement = "top" }: LegendProps): ReactNode {
  const scene = useChartScene("Legend");
  if (scene === null) return null; // PROD outside a Chart
  return <LegendInner scene={scene} placement={placement} />;
}
