/* The fixture of features-table-look.spec.ts: combinations no example of the demo has - stripes under a
   selection and an open detail, a footer that sticks and is cut, a detail beside columns wider than the view. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { Pagination, Search, Toolbar, useTable } from "../../src";

const ROWS = Array.from({ length: 30 }, (_, i) => ({
  id: `FP-${1000 + i}`,
  name: `Depot ${i + 1}`,
  qty: 100000 + i,
  at: new Date(Date.UTC(2026, 2, 1 + (i % 20), 8, 30)),
}));

function Stripes({ name, virtual }: { name: string; virtual?: boolean }) {
  const { Table, Column, RowDetail } = useTable(virtual ? ROWS : ROWS.slice(0, 4), { rowKey: (r) => r.id, virtual });
  return (
    <Table aria-label={name} striped selectable maxHeight={virtual ? "260px" : undefined}>
      <Column value="id" label="Shipment" rowHeader pin="start" />
      <Column value="name" label="Depot" />
      {!virtual && <RowDetail>{(r) => <p style={{ margin: 0 }}>{r.name}</p>}</RowDetail>}
    </Table>
  );
}

function Totals() {
  const { Table, Column, RowActions, Action } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <Table aria-label="Totals" stickyHeader maxHeight="200px" selectable>
      <Column value="name" label="Depot" rowHeader />
      <Column value="at" label="When" format="date-time" aggregate="range" width={90} />
      <Column value="qty" label="Quantity" aggregate="sum" pin="end" />
      <RowActions>
        <Action onSelect={() => {}}>Open</Action>
      </RowActions>
    </Table>
  );
}

function Detail() {
  const { Table, Column, RowDetail } = useTable(ROWS.slice(0, 3), { rowKey: (r) => r.id });
  return (
    <div style={{ width: 400 }}>
      <Table aria-label="Wide">
        <Column value="id" label="Shipment" rowHeader width={300} />
        <Column value="name" label="Depot" width={300} />
        <Column value="qty" label="Quantity" width={300} />
        <RowDetail>
          {(r) => (
            <div style={{ width: r.id === "FP-1001" ? 800 : undefined }} data-testid="detail">
              {r.name}
            </div>
          )}
        </RowDetail>
      </Table>
    </div>
  );
}

function Editing() {
  const { Table, Column } = useTable(ROWS.slice(0, 3), { rowKey: (r) => r.id });
  return (
    <Table aria-label="Editing" grid onCellEdit={() => {}}>
      <Column value="id" label="Shipment" rowHeader />
      <Column value="name" label="Depot" edit="text" />
    </Table>
  );
}

function Narrow() {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={{ width: 236 }}>
      <Table aria-label="Narrow" pageSize={4} grid onRowAdd={() => {}}>
        <Toolbar>
          <Search />
        </Toolbar>
        <Column value="name" label="Depot" rowHeader />
        <Pagination />
      </Table>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <>
    <Stripes name="Stripes" />
    <Stripes name="Virtual" virtual />
    <Totals />
    <Detail />
    <Editing />
    <Narrow />
  </>,
);
