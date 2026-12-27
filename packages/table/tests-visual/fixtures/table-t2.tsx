/* The fixture of features-table-t2.spec.ts: columns that are dragged, a verdict column without room,
   a toolbar on a phone and a badge on a tinted row. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { Badge, Tag } from "@umriss-ui/core";
import type { LimitSet } from "@umriss-ui/core";
import { ColumnGroup, ColumnMenu, Search, Toolbar, useTable } from "../../src";

const ROWS = [
  { id: "FP-1000", name: "North", load: 512.5, gain: -12 },
  { id: "FP-1001", name: "South", load: 182, gain: 4 },
  { id: "FP-1002", name: "East", load: 98765.5, gain: 7 },
];
const LIMITS: LimitSet = { limits: [{ value: 300, side: "upper", severity: "alarm" }] };
const FLOOR: LimitSet = { limits: [{ value: 0, side: "lower", severity: "alarm" }] };

function Widths({ name, widths }: { name: string; widths?: [number, number, number] }) {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={{ width: 700 }}>
      <Table aria-label={name} selectable>
        <Column value="id" label="Shipment" rowHeader width={widths?.[0]} resizable />
        <Column value="name" label="Depot" width={widths?.[1]} resizable />
        <Column value="load" label="Load" width={widths?.[2]} resizable />
      </Table>
    </div>
  );
}

function Verdicts({ name, width }: { name: string; width?: number }) {
  const { Table, Column, VerdictColumn } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={{ width: 600 }}>
      <Table aria-label={name}>
        <Column value="name" label="Depot" rowHeader />
        <VerdictColumn value="load" label="Load" limits={LIMITS} width={width} aggregate="worst" aggregateLabel="Worst" />
        <VerdictColumn value="gain" label="Gain" limits={FLOOR} />
      </Table>
    </div>
  );
}

function Phone() {
  const { Table, Column, Toolbar: Own, RowActions, Action } = { Toolbar, ...useTable(ROWS, { rowKey: (r) => r.id }) };
  return (
    <div style={{ width: 312 }} data-testid="phone">
      <Table aria-label="Phone" selectable>
        <Own>
          <Search />
          <button type="button">Export</button>
        </Own>
        <Column value="name" label="Depot" rowHeader />
        <Column value="load" label="Load" />
        <RowActions>
          <Action bulk onSelect={() => {}}>
            Archive
          </Action>
        </RowActions>
      </Table>
    </div>
  );
}

function Marks() {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={{ width: 400 }}>
      <Table aria-label="Marks">
        <Column value="id" label="Shipment" rowHeader />
        <Column value="name" label="State">
          {(v) => <Badge>{v}</Badge>}
        </Column>
        <Column value="load" label="Tag">
          {() => <Tag>night</Tag>}
        </Column>
      </Table>
    </div>
  );
}

const MANY = Array.from({ length: 30 }, (_, i) => ({ id: `FP-${i}`, team: `Team ${i}` }));

function Panels() {
  const { Table, Column } = useTable(MANY, { rowKey: (r) => r.id, pageSize: 3 });
  return (
    <div style={{ width: 500 }} data-testid="panels">
      <Table aria-label="Panels">
        <Toolbar>
          <ColumnMenu />
        </Toolbar>
        <ColumnGroup label="Place">
          <Column value="id" label="Shipment" rowHeader />
          <Column value="team" label="Team" filter="list" groupable />
        </ColumnGroup>
      </Table>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <>
    <Widths name="Given" widths={[100, 160, 100]} />
    <Widths name="Free" />
    <Verdicts name="Narrow" width={80} />
    <Verdicts name="Open" />
    <Phone />
    <Marks />
    <Panels />
  </>,
);
