import { DataTable, Legend, Tooltip, useChart } from "../../../src";

export const title = "Stack bars that rank by name";
export const lead = "`stack`, `normalize`, `baseline` and groups side by side work as on upright bars; the first series of a group stands on top. Down and up arrows walk the rows.";

/* Open support requests per team by age. */
const REQUESTS = [
  { team: "Billing and subscriptions", fresh: 42, week: 18, older: 7 },
  { team: "Accounts and sign-in", fresh: 31, week: 22, older: 4 },
  { team: "Imports and exports", fresh: 17, week: 9, older: 12 },
  { team: "Mobile applications", fresh: 12, week: 6, older: 3 },
];

export default function StackedRanking() {
  const { Chart, XAxis, YAxis, Bar } = useChart(REQUESTS);
  return (
    <Chart height={260} aria-label="Open requests per team, by age">
      <YAxis value="team" />
      <XAxis label="Open requests" />
      <Bar value="fresh" name="Under a day" stack="age" />
      <Bar value="week" name="Under a week" stack="age" />
      <Bar value="older" name="Older" stack="age" />
      <Legend placement="top" />
      <Tooltip mode="x" />
      <DataTable />
    </Chart>
  );
}
