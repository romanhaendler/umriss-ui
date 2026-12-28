/* The fixture of features-table-draw.spec.ts: the table's own drawing where its features meet.
   `?case=` picks the table. */

import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-mono/400.css";
import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { Badge, Card, CardBody, CardHeader } from "@umriss-ui/core";
import { ColumnGroup, Pagination, Search, Toolbar, useTable } from "../../src";

const ROWS = Array.from({ length: 30 }, (_, i) => ({
  id: `FP-${1000 + i}`,
  name: `Depot ${i + 1}`,
  /* The last team is a hundredth of a percent of the total. */
  team: i % 7 === 6 ? "Tiny" : i % 2 ? "South" : "North",
  qty: i % 7 === 6 ? 1 : 100000 + i,
}));
type Row = (typeof ROWS)[number];

function Groups({ virtual }: { virtual?: boolean }) {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id, virtual });
  return (
    <Table aria-label="Groups" stickyHeader maxHeight="240px">
      <Column value="id" label="Shipment" rowHeader />
      <ColumnGroup label="Place">
        <Column value="name" label="Depot" />
        <Column value="team" label="Team" />
      </ColumnGroup>
      <ColumnGroup label="Figures">
        <Column value="qty" label="Quantity" aggregate="sum" />
      </ColumnGroup>
    </Table>
  );
}

function Grouped({ striped }: { striped?: boolean }) {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id, defaultGrouping: ["team"] });
  return (
    <Table aria-label="Grouped" striped={striped} stickyHeader maxHeight="240px">
      <Column value="id" label="Shipment" rowHeader />
      <Column value="team" label="Team" />
      <Column value="qty" label="Quantity" aggregate="sum" />
    </Table>
  );
}

/* A table with no props of its own: alone, or in the detail of a table with every prop. */
function Plain() {
  const { Table, Column, RowActions, Action } = useTable(ROWS.slice(0, 3), { rowKey: (r) => r.id });
  return (
    <div style={{ width: 600 }} data-testid="plain">
      <Table aria-label="Plain" selectable>
        <Column value="id" label="Shipment" rowHeader />
        <Column value="team" label="Team">
          {(team) => <Badge>{team}</Badge>}
        </Column>
        <Column value="qty" label="Quantity" aggregate="sum" />
        <RowActions>
          <Action onSelect={() => {}}>Open</Action>
        </RowActions>
      </Table>
    </div>
  );
}

function Nest({ virtualAround }: { virtualAround?: boolean }) {
  const { Table, Column, RowDetail, RowActions, Action } = useTable(ROWS.slice(0, 2), {
    rowKey: (r) => r.id,
    defaultGrouping: virtualAround ? undefined : ["team"],
  });
  return (
    <Table
      aria-label="Around"
      density="compact"
      striped
      stickyHeader
      maxHeight="700px"
      selectable
      grid
      onCellEdit={() => {}}
      currentRow="FP-1000"
      onCurrentRowChange={() => {}}
    >
      <Column value="id" label="Shipment" rowHeader pin="start" />
      <ColumnGroup label="Place">
        <Column value="team" label="Team" />
        <Column value="name" label="Depot" edit="text" />
      </ColumnGroup>
      <Column value="qty" label="Quantity" aggregate="sum" />
      <RowDetail>{() => <Plain />}</RowDetail>
      <RowActions>
        <Action onSelect={() => {}}>Open</Action>
      </RowActions>
    </Table>
  );
}

function Pins() {
  const { Table, Column, RowDetail, RowActions, Action } = useTable(ROWS.slice(0, 4), { rowKey: (r) => r.id });
  return (
    <div style={{ width: 700.5 }}>
      <Table aria-label="Pins" selectable stickyHeader maxHeight="300px">
        <Column value="id" label="Shipment" rowHeader pin="start" />
        <Column value="name" label="Depot" width={300.3} />
        <Column value="team" label="Team" width={300.3} />
        <Column value="qty" label="Quantity" aggregate="sum" />
        <RowDetail>{(r: Row) => r.name}</RowDetail>
        <RowActions>
          <Action onSelect={() => {}}>Delete</Action>
        </RowActions>
      </Table>
    </div>
  );
}

function Head() {
  const { Table, Column } = useTable(ROWS.slice(0, 3), { rowKey: (r) => r.id });
  return (
    <Table aria-label="Head" selectable>
      <Column value="name" label="Depot" filter="list" />
      <Column value="team" label="Team" width={60} />
      <Column value="qty" label="Quantity" filter="range" />
    </Table>
  );
}

interface Branch {
  id: string;
  name: string;
  kids?: Branch[];
}

function Tree() {
  const data: Branch[] = [{ id: "A", name: "Branch A", kids: [{ id: "A1", name: "Leaf" }] }];
  const { Table, Column, RowDetail } = useTable(data, { rowKey: (r) => r.id, childRows: (r) => r.kids });
  return (
    <Table aria-label="Tree" selectable>
      <Column value="name" label="Name" rowHeader />
      <RowDetail>{(r) => <p style={{ margin: 0 }}>Detail of {r.name}</p>}</RowDetail>
    </Table>
  );
}

function Scrolling() {
  const { Table, Column, RowDetail } = useTable(ROWS.slice(0, 3), { rowKey: (r) => r.id });
  return (
    <div style={{ width: 360 }}>
      <Table aria-label="Scrolling">
        <Column value="id" label="Shipment" rowHeader width={300} />
        <Column value="name" label="Depot" width={300} />
        <RowDetail>{(r: Row) => <p style={{ margin: 0 }}>{r.name}</p>}</RowDetail>
      </Table>
    </div>
  );
}

function Paged({ rows = 23, loading, width }: { rows?: number; loading?: boolean; width?: number }) {
  const { Table, Column } = useTable(loading ? [] : ROWS.slice(0, rows), { rowKey: (r) => r.id, pageSize: 7 });
  return (
    <div style={{ width }}>
      <Table aria-label="Paged" loading={loading} selectable>
        <Toolbar>
          <Search />
        </Toolbar>
        <Column value="id" label="Shipment" rowHeader />
        <Column value="qty" label="Quantity" />
        <Pagination />
      </Table>
    </div>
  );
}

function Flush() {
  return (
    <Card>
      <CardHeader title="Depots" divider />
      <CardBody flush>
        <Head />
      </CardBody>
    </Card>
  );
}

const query = new URLSearchParams(location.search);
const width = Number(query.get("width")) || undefined;
const cases: Record<string, () => React.JSX.Element> = {
  groups: () => <Groups />,
  virtualGroups: () => <Groups virtual />,
  grouped: () => <Grouped />,
  striped: () => <Grouped striped />,
  nest: () => (
    <>
      <Plain />
      <Nest />
    </>
  ),
  pins: () => <Pins />,
  head: () => <Head />,
  tree: () => <Tree />,
  scrolling: () => <Scrolling />,
  paged: () => <Paged width={width} />,
  loading: () => <Paged loading />,
  nothing: () => <Paged rows={0} />,
  flush: () => <Flush />,
};

createRoot(document.getElementById("root")!).render(cases[query.get("case")!]!());
