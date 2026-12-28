/* The fixture of features-print.spec.ts: one chart per `?case`, with text after it. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { DataTable, Legend, LimitLine, useChart } from "../../src";

const ROWS = Array.from({ length: 60 }, (_, i) => ({ hour: i, units: 100 + i }));
const SERIES = Array.from({ length: 18 }, (_, s) => `Line ${s + 1} of eighteen`);

const name = new URLSearchParams(location.search).get("case")!;

/** Sixty names above or below the plot: more than the two fifths of the chart the legend takes on screen. */
const MANY = Array.from({ length: 60 }, (_, s) => `Station number ${s + 1} of sixty`);

function Many({ height = 300 }: { height?: number | null }) {
  const { Chart, XAxis, YAxis, Line } = useChart(ROWS);
  return (
    <Chart height={height ?? undefined} aria-label="Units per hour">
      <XAxis value="hour" />
      <YAxis />
      {MANY.map((series) => (
        <Line key={series} value="units" name={series} />
      ))}
      <Legend placement={name === "many-bottom" ? "bottom" : "top"} />
    </Chart>
  );
}

/** Two in one row of a grid: each as tall as the row, which grows with either. */
const Pair = () => (
  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gridAutoRows: "minmax(320px, auto)" }}>
    <div>
      <Many height={null} />
    </div>
    <div>
      <Many height={null} />
    </div>
  </div>
);

function Case() {
  const { Chart, XAxis, YAxis, Line } = useChart(ROWS);
  return (
    <Chart height={name === "legend" ? 280 : 300} aria-label="Units per hour">
      <XAxis value="hour" />
      <YAxis />
      {name === "legend" ? (
        SERIES.map((series) => <Line key={series} value="units" name={series} />)
      ) : (
        <Line value="units" name="Units" />
      )}
      {name === "legend" && <Legend placement="right" />}
      {name === "limit" && <LimitLine value={130} label="Limit" />}
      {name === "table" && <DataTable />}
    </Chart>
  );
}

createRoot(document.getElementById("root")!).render(
  <>
    {name === "pair" ? <Pair /> : name.startsWith("many") ? <Many /> : <Case />}
    <p>After the chart.</p>
  </>,
);
