/* The fixture of cut-tip.spec.ts: a table with cut values and cut column names in a modal, in a popover
   and in the window's bottom right corner; under `?wide` with its cut columns scrolled out of view, plain and
   in grid mode - places no example of the demo has. */

import "@umriss-ui/core/styles.css";
import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button, Modal, Popover } from "@umriss-ui/core";
import { useTable } from "../../src";

const ROWS = Array.from({ length: 4 }, (_, i) => ({
  id: `FP-${i + 1}`,
  weight: 12.4 + i,
  note: `Row ${i + 1}: the driver rings at the gate on the north side and waits for the crane`,
}));

function Shipments({ name }: { name: string }) {
  const [current, setCurrent] = useState<string>();
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <Table aria-label={name} currentRow={current} onCurrentRowChange={setCurrent}>
      <Column value="id" label="Shipment" rowHeader />
      <Column value="weight" label="Gross weight in kilograms" width={90} sortable={false} />
      <Column value="note" label="Note" width={160} />
    </Table>
  );
}

function Wide({ name, grid }: { name: string; grid?: boolean }) {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={{ width: 360, marginBottom: 120 }}>
      <Table aria-label={name} grid={grid} stickyHeader maxHeight="110px">
        <Column value="id" label="Shipment" rowHeader width={380} sortable={false} />
        <Column value="note" label="Note" width={160} sortable={false} />
        <Column value="weight" label="Gross weight in kilograms" width={90} sortable={false} />
      </Table>
    </div>
  );
}

function Page() {
  const [modal, setModal] = useState(false);
  const [panel, setPanel] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button onClick={() => setModal(true)}>Open the modal</Button>
      <Button ref={anchor} onClick={() => setPanel(true)}>
        Open the panel
      </Button>
      <Modal open={modal} onClose={() => setModal(false)} title="Shipments of the day">
        <Shipments name="In a modal" />
      </Modal>
      <Popover open={panel} onOpenChange={setPanel} anchorRef={anchor} aria-label="Panel">
        <Shipments name="In a panel" />
      </Popover>
      <div style={{ position: "fixed", right: 0, bottom: 0, width: 360 }}>
        <Shipments name="In the corner" />
      </div>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  location.search === "?wide" ? (
    <>
      <Button>Before</Button>
      <Wide name="Plain" />
      <Wide name="Grid" grid />
    </>
  ) : (
    <Page />
  ),
);
