/* The fixture of features-print.spec.ts: one table per `?case`. */

import "@umriss-ui/core/styles.css";
import { Card, CardBody, CardHeader } from "@umriss-ui/core";
import { createRoot } from "react-dom/client";
import { Pagination, useTable } from "../../src";

const query = new URLSearchParams(location.search);
const name = query.get("case")!;
const count = Number(query.get("n") ?? 40);
const ROWS = Array.from({ length: count }, (_, i) => ({
  id: `r${i + 1}`,
  no: `SH-${1001 + i}`,
  group: `Hall ${Math.floor(i / 12) + 1}`,
  customer: `Northern Freight and Storage Company ${i + 1}`,
  destination: "Hamburg harbour, gate four",
  carrier: "Rail and road combined",
  note: "Waiting at the north gate for the second driver",
  due: "17/03/2026",
  qty: 1000,
}));

function Plain() {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id, virtual: name === "virtual", ...(name === "paged" ? { pageSize: 10 } : {}) });
  return (
    <Table aria-label="Shipments" maxHeight={name === "virtual" ? "300px" : undefined}>
      <Column value="no" label="Shipment" rowHeader />
      <Column value="qty" label="Quantity" aggregate="sum" />
      {name === "paged" && <Pagination />}
    </Table>
  );
}

function Wide() {
  const { Table, Column } = useTable(ROWS.slice(0, 3), { rowKey: (r) => r.id });
  return (
    <Table aria-label="Shipments">
      <Column value="no" label="Shipment" rowHeader width={140} />
      <Column value="customer" label="Customer" width={260} />
      <Column value="destination" label="Destination" width={220} />
      <Column value="carrier" label="Carrier" width={200} />
      <Column value="note" label="Note" width={240} />
      <Column value="due" label="Due date" width={100} />
      <Column value="qty" label="Quantity" width={100} aggregate="sum" />
    </Table>
  );
}

function Empty() {
  const { Table, Column } = useTable<(typeof ROWS)[number]>([], { rowKey: (r) => r.id });
  return (
    <Table aria-label="Shipments">
      <Column value="no" label="Shipment" rowHeader />
      <Column value="customer" label="Customer" />
      <Column value="qty" label="Quantity" />
    </Table>
  );
}

function Grouped() {
  const { Table, Column, RowDetail } = useTable(ROWS, {
    rowKey: (r) => r.id,
    ...(name === "grouped" ? { defaultGrouping: ["group"] } : {}),
  });
  return (
    <Table aria-label="Shipments">
      <Column value="no" label="Shipment" rowHeader />
      <Column value="group" label="Hall" />
      <Column value="qty" label="Quantity" />
      {name === "detail" && <RowDetail>{(row) => <div style={{ height: 40 }}>Detail of {row.no}</div>}</RowDetail>}
    </Table>
  );
}

/* A long table in a card: plain, flush and folding. */
function Cards() {
  return (
    <>
      {[{ title: "Plain" }, { title: "Flush", flush: true }, { title: "Folding", collapsible: true }].map(({ title, flush, collapsible }) => (
        <Card key={title} collapsible={collapsible}>
          <CardHeader title={title} />
          <CardBody flush={flush}>
            <Plain />
          </CardBody>
        </Card>
      ))}
    </>
  );
}

const Case = name === "card" ? Cards : name === "wide" ? Wide : name === "empty" ? Empty : name === "grouped" || name === "detail" ? Grouped : Plain;

createRoot(document.getElementById("root")!).render(
  <>
    <div style={{ minHeight: Number(query.get("gap") ?? 0) }}>Before the table.</div>
    <Case />
    <p>After the table.</p>
  </>,
);
