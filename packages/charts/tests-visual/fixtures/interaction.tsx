/* The fixture of features-interaction-room.spec.ts: a tooltip and a data table
   with more to say than there is room for - one chart per `?case`. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { useEffect, type CSSProperties } from "react";
import { DataTable, Legend, LimitLine, Tooltip, useChart } from "../../src";
import { GERMAN_CHARTS_WORDING } from "../../src/wording/de";


const query = new URLSearchParams(location.search);
const which = query.get("case") ?? "state";
if (query.has("dark")) document.documentElement.style.colorScheme = "dark";
if (query.has("large")) document.documentElement.style.fontSize = "200%";
const width = Number(query.get("w") ?? 700);
const height = Number(query.get("h") ?? 300);
const wording = query.has("de") ? GERMAN_CHARTS_WORDING : undefined;
const box: CSSProperties = { width, fontFamily: "system-ui" };

const rows = Array.from({ length: 20 }, (_, i) => ({ i, t: Date.UTC(2026, 0, 5, 9, i), v: 10 + (i % 7), w: 5 + (i % 4) }));
const label = "Waiting for the loading bay to be cleared by the warehouse before the next one";

function State() {
  const { Chart, XAxis, YAxis, StateBand } = useChart(rows);
  return (
    <Chart aria-label="State" height={height} wording={wording}>
      <XAxis value="i" />
      <YAxis />
      <StateBand name="Vehicle 12" state={() => 0} states={[{ label, color: "#888" }]} />
      <Tooltip />
    </Chart>
  );
}

function Long() {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Long" height={height} wording={wording}>
      <XAxis value="i" />
      <YAxis />
      <Line value="v" name="Response time of the slowest region" format={() => "x".repeat(60)} />
      <Line value="w" name="Verarbeitungsgeschwindigkeit" format={(v) => `${v} items per hour, averaged over the whole shift`} />
      <Tooltip />
    </Chart>
  );
}

const boxes = Array.from({ length: 6 }, (_, i) => ({ i, lo: 100, q1: 200, med: 300 + i, q3: 400, hi: 500, out: Array.from({ length: 30 }, (_, k) => 1000 + k * 111.5) }));
function Boxes() {
  const { Chart, XAxis, YAxis, BoxPlot } = useChart(boxes);
  return (
    <Chart aria-label="Boxes" height={height} wording={wording}>
      <XAxis value="i" />
      <YAxis />
      <BoxPlot name="Response time" lowerWhisker="lo" lowerQuartile="q1" median="med" upperQuartile="q3" upperWhisker="hi" outliers="out" mean="med" count="q1" format={(v) => `${v.toFixed(1)} ms`} />
      <Tooltip />
    </Chart>
  );
}

function Stack() {
  const { Chart, XAxis, YAxis, Area } = useChart(rows);
  return (
    <Chart aria-label="Stack" height={height}>
      <XAxis value="i" />
      <YAxis />
      {Array.from({ length: 30 }, (_, k) => (
        <Area key={k} stack="s" name={`Station ${k + 1}`} value="w" />
      ))}
      <LimitLine value={50} label="Upper limit" />
      <LimitLine value={20} label="Lower limit" />
      <Tooltip limits />
    </Chart>
  );
}

function Table() {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Table" height={height}>
      <XAxis value="t" time />
      <YAxis />
      {Array.from({ length: 12 }, (_, k) => (
        <Line key={k} name={`Station ${k + 1}`} value="v" />
      ))}
      <DataTable />
    </Chart>
  );
}

function Bars() {
  const hook = useChart(rows.slice(0, 8), { onRange: () => undefined });
  useEffect(() => {
    Object.assign(window, { png: () => hook.toPng().then((b) => URL.createObjectURL(b)) });
  });
  const { Chart, XAxis, YAxis, Bar } = hook;
  return (
    <Chart aria-label="Bars" height={height}>
      <XAxis value="i" />
      <YAxis />
      <Bar value="v" name="Actual" />
      <Bar value="w" name="Budget" />
      <Legend />
      <Tooltip />
      <DataTable />
    </Chart>
  );
}

/** Both axes named: the titles take the pointer for their tips. */
function Titled() {
  const picked: number[] = ((window as unknown as { picked: number[] }).picked = []);
  const { Chart, XAxis, YAxis, Line } = useChart(rows, { onSelect: (hit) => picked.push(hit.points[0]!.index) });
  return (
    <Chart aria-label="Titled" height={height}>
      <XAxis value="i" label="Minutes since the start of the shift" />
      <YAxis label="Pressure in the chamber" />
      <Line value="v" name="Pressure" />
      <Tooltip />
    </Chart>
  );
}

const Case = { titled: Titled, state: State, long: Long, boxes: Boxes, stack: Stack, table: Table, bars: Bars }[which]!;
createRoot(document.getElementById("root")!).render(
  <div style={box}>
    <Case />
  </div>,
);
