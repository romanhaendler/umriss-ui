import { Badge } from "@umriss-ui/core";
import { useTable } from "../../../src";

export const title = "Say what an absent value means";
export const lead = "`absent` takes a node or a function of the row and stands in place of the dash; sorting, totals and the export still treat the value as absent.";

interface WorkOrder {
  number: string;
  status: "planned" | "running";
  operator: string | null;
  scrap: number | null;
}

const ORDERS: WorkOrder[] = [
  { number: "WO-7301", status: "running", operator: "Shift A", scrap: 12 },
  { number: "WO-7302", status: "running", operator: null, scrap: 3 },
  { number: "WO-7303", status: "planned", operator: "Shift B", scrap: null },
  { number: "WO-7304", status: "planned", operator: null, scrap: null },
];

export default function AbsentValue() {
  const { Table, Column } = useTable(ORDERS, { rowKey: (o) => o.number });

  return (
    <Table aria-label="Work orders">
      <Column value="number" label="Order" rowHeader />
      <Column value="status" label="Status" />
      <Column value="operator" label="Operator" absent={<Badge tone="warning">unassigned</Badge>} />
      <Column value="scrap" label="Scrap (pcs)" aggregate="sum" absent={(o) => (o.status === "planned" ? "not started" : undefined)} />
    </Table>
  );
}
