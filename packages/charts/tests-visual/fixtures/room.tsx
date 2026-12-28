/* The fixture of features-room.spec.ts: crowded charts the demo has no example
   of - one per `?case`. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import type { ComponentType, CSSProperties } from "react";
import { DataTable, Legend, LimitBand, LimitLine, useChart } from "../../src";

const query = new URLSearchParams(location.search);
const which = query.get("case") ?? "series";
if (query.has("dark")) document.documentElement.style.colorScheme = "dark";
const width = Number(query.get("w") ?? 320);
const height = Number(query.get("h") ?? 200);
const box: CSSProperties = { width, fontFamily: "system-ui" };

const rows = Array.from({ length: 20 }, (_, i) => ({ i, v: 600 + Math.sin(i / 2), low: -5 + i * 2 }));

function Series() {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Thirty series" height={height}>
      <XAxis value="i" />
      <YAxis />
      {Array.from({ length: 30 }, (_, k) => (
        <Line key={k} name={`Station ${k + 1}`} value={(d) => Math.sin(d.i / 4 + k) * 3 + k} />
      ))}
      <Legend placement={(query.get("side") as "top" | "bottom") ?? "top"} />
    </Chart>
  );
}

function Pair() {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Two series" height={height}>
      <XAxis value="i" />
      <YAxis />
      <Line value="v" name="Length" />
      <Line value="low" name="Low" />
      <Legend placement="bottom" />
    </Chart>
  );
}

function Limits() {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Limits" height={height}>
      <XAxis value="i" label="Minute" />
      <YAxis label="mm" />
      <LimitBand from={597.5} to={602.5} label="Specification" />
      <LimitBand role="control" from={599} to={601} label="±3σ" />
      <LimitLine role="control" value={600} label="Centre" />
      <LimitLine value={600.2} severity="warning" label="Watch" />
      <LimitLine value={602.5} label="Upper" />
      <LimitLine value={597.5} label="Lower" />
      <Line value="v" name="Length" />
    </Chart>
  );
}

function Ends() {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Zero and ten" height={height}>
      <XAxis value="i" />
      <YAxis domain={[0, 10]} />
      <LimitLine value={0} label="Zero" />
      <LimitLine value={10} label="Ten" />
      <Line value={(d) => d.i / 3} name="Level" />
    </Chart>
  );
}

function Empty() {
  const { Chart, XAxis, YAxis, Line } = useChart([] as typeof rows);
  return (
    <Chart aria-label="Nothing" height={height} empty="Instandhaltungskoordinationsverzeichnis">
      <XAxis value="i" />
      <YAxis />
      <Line value="v" name="Length" />
    </Chart>
  );
}

function Table() {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label="Table" height={height}>
      <XAxis value="i" />
      <YAxis />
      <Line value="v" name="Coolant supply temperature at the inlet of the injection moulding machine in hall seven" />
      <DataTable />
    </Chart>
  );
}

const CELLS = Array.from({ length: 24 * 3 }, (_, i) => ({ hour: i % 24, day: ["Mon", "Tue", "Wed"][Math.floor(i / 24)]!, v: i % 31 }));

function Bar() {
  const { Chart, XAxis, YAxis, Matrix } = useChart(CELLS);
  return (
    <Chart aria-label="Load" height={height}>
      <XAxis value="hour" />
      <YAxis />
      <Matrix row="day" level="v" coloring={{ kind: "gradient", stops: ["#eff6ff", "#bfdbfe", "#60a5fa", "#2563eb", "#1e3a8a"] }} name="Load" />
      <Legend />
      <DataTable />
    </Chart>
  );
}

const CASES: Record<string, ComponentType> = { series: Series, limits: Limits, ends: Ends, empty: Empty, table: Table, bar: Bar, pair: Pair };
const Case = CASES[which]!;

createRoot(document.getElementById("root")!).render(
  <div style={{ padding: 40 }}>
    <div style={box}>
      <Case />
    </div>
  </div>,
);
