import { useState } from "react";
import { useTable } from "../../../src";

export const title = "Edit a column that keeps its side";
export const lead = "A cell's editor stands where its value stood: `align` sets the side of the column, and the field or checkbox follows it.";

interface Order {
  id: string;
  part: string;
  quantity: number;
  unit: string;
  due: Date;
  urgent: boolean;
}

const ORDERS: Order[] = [
  { id: "o1", part: "Flange", quantity: 40, unit: "pcs", due: new Date(2026, 2, 17), urgent: false },
  { id: "o2", part: "Gasket", quantity: 250, unit: "box", due: new Date(2026, 2, 20), urgent: true },
];

export default function EditAlignedColumns() {
  const [orders, setOrders] = useState(ORDERS);
  const { Table, Column } = useTable(orders, { rowKey: (o) => o.id });
  return (
    <Table
      grid
      aria-label="Orders"
      onCellEdit={(edit) => setOrders((all) => all.map((o) => (o.id === edit.rowKey ? { ...o, [edit.columnId]: edit.value } : o)))}
    >
      <Column value="part" label="Part" rowHeader align="end" edit="text" width={140} />
      <Column value="quantity" label="Quantity" align="start" edit="number" width={120} />
      <Column value="unit" label="Unit" align="center" edit="select" editOptions={["pcs", "box"]} width={120} />
      <Column value="due" label="Due" align="center" edit="date" width={180} />
      <Column value="urgent" label="Urgent" align="center" edit="boolean" width={90} />
    </Table>
  );
}
