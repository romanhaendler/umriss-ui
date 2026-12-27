/* The fixture of features-measure.spec.ts: tables the demo has no example of -
   in a modal and a popover, under CSS zoom and scale - one per `?case`. */

import "@umriss-ui/core/styles.css";
import { StrictMode, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { Button, Modal, Popover } from "@umriss-ui/core";
import { Pagination, useTable } from "../../src";

const ROWS = Array.from({ length: 12 }, (_, i) => ({ id: `r${i + 1}`, name: `Order ${i + 1}`, qty: (i + 1) * 10, note: "Waiting at the north gate" }));

const query = new URLSearchParams(location.search);
const scaled: CSSProperties = query.has("zoom")
  ? { zoom: Number(query.get("zoom")) }
  : query.has("scale")
    ? { transform: `scale(${query.get("scale")})`, transformOrigin: "0 0" }
    : {};

function Sticky() {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={query.has("w") ? { width: Number(query.get("w")) } : scaled}>
      <Table aria-label="Orders" stickyHeader maxHeight={query.has("free") ? undefined : "220px"}>
        <Column value="name" label="Order" rowHeader />
        <Column value="qty" label="Quantity" aggregate="sum" />
      </Table>
    </div>
  );
}

function Overlays() {
  const [modal, setModal] = useState(false);
  const [panel, setPanel] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button onClick={() => setModal(true)}>Open the modal</Button>
      <Button ref={anchor} onClick={() => setPanel(true)}>
        Open the panel
      </Button>
      <Modal open={modal} onClose={() => setModal(false)} title="Orders">
        <Sticky />
      </Modal>
      <Popover open={panel} onOpenChange={setPanel} anchorRef={anchor} aria-label="Panel">
        <Sticky />
      </Popover>
    </>
  );
}

function Pins() {
  const { Table, Column, RowDetail } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={{ width: 420, ...scaled }}>
      <Table aria-label="Pinned" selectable>
        <RowDetail>{(row) => row.note}</RowDetail>
        <Column value="name" label="Order" rowHeader pin="start" width={120} />
        <Column value="note" label="Note" width={300} resizable />
        <Column value="qty" label="Quantity" width={200} />
      </Table>
    </div>
  );
}

function Walk() {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={{ width: 360 }}>
      <Table aria-label="Walk" grid maxHeight="320px">
        <Column value="name" label="Order" rowHeader pin="start" width={120} />
        {[1, 2, 3, 4].map((i) => (
          <Column key={i} id={`n${i}`} value={(r) => `k number ${i} ${r.qty}`} label={`Column ${i}`} width={110} />
        ))}
      </Table>
    </div>
  );
}

function Hidden() {
  const [, setRender] = useState(0);
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id, defaultGrouping: ["note"] });
  return (
    <>
      <Button onClick={() => setRender((n) => n + 1)}>Render</Button>
      {/* Shown and hidden through the DOM, as a tab of the application's does it: no render of the table. */}
      <div id="panel" style={{ display: "none" }}>
        <Table aria-label="Hidden" stickyHeader maxHeight="220px">
          <Column value="name" label="Order" rowHeader />
          <Column value="note" label="Note" />
          <Column value="qty" label="Quantity" />
        </Table>
      </div>
    </>
  );
}

const DUE = Array.from({ length: 4 }, (_, i) => ({ id: `d${i}`, due: new Date(2026, 1, 3 + i, 14, 30), at: new Date(2026, 1, 3 + i, 14, 30), state: "Waiting for release", task: "Task number 3", hours: 1234567 }));

function Editors() {
  const { Table, Column } = useTable(DUE, { rowKey: (r) => r.id });
  return (
    <div style={{ width: Number(query.get("width") ?? 640) }}>
      <Table aria-label="Editors" grid editMode={query.has("row") ? "row" : undefined} onCellEdit={() => {}} onRowSave={() => {}}>
        <Column value="due" label="Due" format="date" edit="date" width={90} />
        <Column value="state" label="State" edit="select" editOptions={["Waiting for release", "Done"]} width={90} />
        <Column value="task" label="Task" edit="text" width={70} />
        <Column value="hours" label="Hours" edit="number" width={64} />
        <Column value="at" label="At" format="dateTime" edit="dateTime" width={100} />
      </Table>
    </div>
  );
}

const ORDERS = [1, 2, 3, 4, 5, 6].map((i) => ({ id: `R${i}`, name: `R${i}`, qty: i * 10 }));

/* A live update on demand: "R3 sorts away" or "R3 is removed". What is reported stands under the table. */
function Live() {
  const [rows, setRows] = useState(ORDERS);
  const [reports, setReports] = useState<string[]>([]);
  const t = useTable(rows, { rowKey: (o) => o.id, pageSize: 4, defaultSort: { column: "qty", direction: "asc" } });
  const { Table, Column } = t;
  Object.assign(window, {
    moveRow: () => setRows(ORDERS.map((o) => (o.id === "R3" ? { ...o, qty: 100 } : o))),
    removeRow: () => setRows(ORDERS.filter((o) => o.id !== "R3")),
  });
  return (
    <>
      <Table
        aria-label="Live"
        grid
        editMode={query.has("row") ? "row" : undefined}
        onCellEdit={(e) => setReports((r) => [...r, `${String(e.rowKey)} ${String(e.value)}`])}
        onRowSave={(e) => setReports((r) => [...r, `${String(e.rowKey)} saved`])}
      >
        <Pagination />
        <Column value="name" label="Name" rowHeader edit="text" />
        <Column value="qty" label="Quantity" />
      </Table>
      <output>{reports.join(", ")}</output>
    </>
  );
}

const CASES: Record<string, () => React.ReactNode> = { live: Live, overlay: Overlays, pins: Pins, walk: Walk, hidden: Hidden, editors: Editors };
const Case = CASES[query.get("case") ?? "overlay"]!;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Case />
  </StrictMode>,
);
