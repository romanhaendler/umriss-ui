/* The fixture of features-drawing.spec.ts: charts the demo has no example of -
   marks at the ends of the domain, long texts, dense cells and states - one per
   `?case`. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { useEffect, type CSSProperties } from "react";
import { Legend, LimitLine, useChart } from "../../src";

const query = new URLSearchParams(location.search);
const which = query.get("case") ?? "picture";
if (query.has("dark")) document.documentElement.style.colorScheme = "dark";
const width = Number(query.get("w") ?? 460);
const box: CSSProperties = { width, fontFamily: "system-ui" };

declare global {
  interface Window {
    picture?: () => Promise<string>;
  }
}

const LONG = "Response time of the refund service measured at the outer gateway in milliseconds";
const COURSE = Array.from({ length: 11 }, (_, i) => ({ x: i, low: 0, high: 100, mid: 20 + ((i * 37) % 60) }));
const CELLS = Array.from({ length: 24 * 7 }, (_, i) => ({ hour: i % 24, day: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][Math.floor(i / 24)]!, v: 10 + ((i * 7) % 21) }));
const BARS = [{ k: "North", v: 40 }, { k: "East", v: -30 }, { k: "South", v: 25 }, { k: "West", v: 8 }];
const MANY = Array.from({ length: 2000 }, (_, i) => ({ x: i, v: 60, s: i % 5 === 0 ? 1 : 0 }));
const BLUES = ["#eff6ff", "#dbeafe", "#bfdbfe", "#93c5fd", "#60a5fa", "#2563eb", "#1e3a8a"];
const POINTS = Array.from({ length: 100_000 }, (_, i) => ({ x: i, v: (i * 7919) % 101 }));
const STATES = [{ label: "Run", color: "#15803d" }, { label: "Fault", color: "var(--uc-color-alarm)" }];

/** Hands the chart's picture to the test. */
function usePicture(toPng: () => Promise<Blob>) {
  useEffect(() => {
    window.picture = async () => URL.createObjectURL(await toPng());
  }, [toPng]);
}

function Picture() {
  const { Chart, XAxis, YAxis, Line, toPng } = useChart(COURSE);
  usePicture(toPng);
  return (
    <Chart aria-label="Course" height={220}>
      <XAxis value="x" label={LONG} />
      <YAxis label={LONG} />
      <Line value="mid" name="Refunds" />
      <LimitLine value={60} severity="alarm" label={LONG} />
      <Legend />
    </Chart>
  );
}

function Matrix({ labels }: { labels: boolean }) {
  const { Chart, XAxis, YAxis, Matrix, toPng } = useChart(query.has("loading") ? [] : CELLS);
  usePicture(toPng);
  return (
    <Chart aria-label="Load" height={240} loading={query.has("loading")}>
      <XAxis value="hour" />
      <YAxis />
      <Matrix row="day" level="v" coloring={{ kind: "gradient", stops: BLUES }} labels={labels} name="Load" />
      <Legend />
    </Chart>
  );
}

function Ends() {
  const { Chart, XAxis, YAxis, Line } = useChart(COURSE);
  return (
    <Chart aria-label="Ends" height={220}>
      <XAxis value="x" />
      <YAxis domain={[0, 100]} />
      <Line value="low" name="Floor" strokeWidth={6} markers="never" />
      <Line value="high" name="Ceiling" strokeWidth={6} markers="never" />
      <LimitLine value={10} orientation="x" label="End" />
    </Chart>
  );
}

function Bars() {
  const { Chart, XAxis, YAxis, Bar } = useChart(query.has("loading") ? [] : BARS);
  return (
    <Chart aria-label="Balance" height={220} loading={query.has("loading")}>
      <XAxis value="k" />
      <YAxis />
      <Bar value="v" name="Balance" />
      <LimitLine value={20} severity="alarm" label="Target" />
    </Chart>
  );
}

function ManyBars() {
  const { Chart, XAxis, YAxis, Bar } = useChart(MANY);
  return (
    <Chart aria-label="Many bars" height={160}>
      <XAxis value="x" />
      <YAxis />
      <Bar value="v" name="Count" />
    </Chart>
  );
}

function ManyStates() {
  const { Chart, XAxis, YAxis, StateBand } = useChart(MANY);
  return (
    <Chart aria-label="Many states" height={100}>
      <XAxis value="x" />
      <YAxis />
      <StateBand state="s" states={STATES} name="Line 3" />
      <Legend />
    </Chart>
  );
}

function Points() {
  const { Chart, XAxis, YAxis, Line } = useChart(POINTS);
  return (
    <Chart aria-label="Points" height={220}>
      <XAxis value="x" />
      <YAxis />
      <Line value="v" name="Readings" />
    </Chart>
  );
}

createRoot(document.getElementById("root")!).render(
  <div style={box}>
    {which === "matrix" ? <Matrix labels /> : which === "ends" ? <Ends /> : which === "bars" ? <Bars /> : which === "points" ? <Points /> : which === "dense" ? <><ManyBars /><ManyStates /></> : <Picture />}
  </div>,
);
