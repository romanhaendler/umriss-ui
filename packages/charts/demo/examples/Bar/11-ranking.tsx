import { LimitLine, Tooltip, useChart } from "../../../src";

export const title = "Rank by name, with bars along x";
export const lead = "Give the y axis the `value` in place of the x axis: the names stand on the left in the order of the rows, the first at the top, and each bar grows to the right. The x axis measures, so a limit on a value takes `orientation=\"x\"`.";

/* Views of the help pages in one month, the most read first - sorted where
   the rows come from, not by the chart. */
const PAGES = [
  { page: "Getting started with the editor", views: 940 },
  { page: "Import contacts from a spreadsheet", views: 610 },
  { page: "Change the address of an invoice", views: 180 },
];

export default function Ranking() {
  const { Chart, XAxis, YAxis, Bar } = useChart(PAGES);
  return (
    <Chart height={200} aria-label="Views per help page">
      <YAxis value="page" />
      <XAxis />
      <Bar value="views" name="Views" />
      <LimitLine orientation="x" value={500} label="Target" />
      <Tooltip mode="x" />
    </Chart>
  );
}
