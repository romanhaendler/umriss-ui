import { useTable } from "../../../src";

export const title = "Start with the largest";
export const lead = "`firstSort=\"desc\"` makes the first sort of a column descending, for counts, costs and durations; the next one turns it.";

interface Stoppage {
  station: string;
  stops: number;
  minutes: number;
}

const STOPPAGES: Stoppage[] = [
  { station: "Filler 1", stops: 4, minutes: 38 },
  { station: "Capper", stops: 11, minutes: 52 },
  { station: "Labeller", stops: 7, minutes: 96 },
  { station: "Case packer", stops: 2, minutes: 14 },
  { station: "Palletiser", stops: 5, minutes: 71 },
];

export default function LargestFirst() {
  const { Table, Column } = useTable(STOPPAGES, { rowKey: (s) => s.station });

  return (
    <Table aria-label="Stoppages per station">
      <Column value="station" label="Station" rowHeader />
      <Column value="stops" label="Stops" firstSort="desc" />
      <Column value="minutes" label="Down (min)" firstSort="desc" />
    </Table>
  );
}
