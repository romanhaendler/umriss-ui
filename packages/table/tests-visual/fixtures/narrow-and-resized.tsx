/* The fixture of features-narrow-and-resized.spec.ts: toolbars without room, columns dragged in a frame that
   changes, a detail with things reaching out of it, a Row draft under a search. */

import "@umriss-ui/core/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "@umriss-ui/core";
import { ColumnMenu, Export, Search, Toolbar, useTable } from "../../src";
import type { TableView } from "../../src";

const ROWS = [1, 2, 3].map((i) => ({ id: `FP-${1000 + i}`, name: `Depot ${i}`, note: `Note ${i}`, qty: i * 10 }));

/* `callers`: a button of the application's own beside the library's tools. */
function Narrow({ name, width, callers }: { name: string; width: number; callers?: boolean }) {
  const t = useTable(ROWS, { rowKey: (r) => r.id });
  const { Table, Column, RowActions, Action } = t;
  return (
    <div style={{ width }}>
      <Table aria-label={name} selectable>
        <Toolbar>
          <Search />
          {callers ? <Button disabled={!t.selection.count}>Assign to me</Button> : <Export />}
        </Toolbar>
        <Column value="name" label="Depot" rowHeader />
        <RowActions>
          <Action bulk onSelect={() => {}}>
            Archive
          </Action>
        </RowActions>
      </Table>
    </div>
  );
}

let kept: TableView = {};

function Flexing() {
  const [{ width, run, view }, setFrame] = useState<{ width: number; run: number; view: TableView }>({ width: 700, run: 0, view: {} });
  return (
    <div data-testid="flex">
      <button type="button" onClick={() => setFrame((f) => ({ ...f, width: 950 }))}>Widen</button>
      <button type="button" onClick={() => setFrame((f) => ({ ...f, width: 660 }))}>Shrink</button>
      <button type="button" onClick={() => setFrame({ width: 900, run: run + 1, view: kept })}>Reload</button>
      <div style={{ width }} data-width={width}>
        <Flex key={run} view={view} />
      </div>
    </div>
  );
}

function Flex({ view }: { view: TableView }) {
  const t = useTable(ROWS, { rowKey: (r) => r.id, initialView: view, onViewChange: (v) => (kept = v) });
  const { Table, Column } = t;
  return (
    <Table aria-label="Flex">
      <Toolbar>
        <ColumnMenu />
      </Toolbar>
      <Column value="id" label="Id" rowHeader resizable />
      <Column value="name" label="Name" flex={1} resizable />
      <Column value="note" label="Note" flex={1} resizable />
      <Column value="qty" label="Qty" resizable />
    </Table>
  );
}

function Draft() {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={{ width: 700 }}>
      <Table aria-label="Draft" grid editMode="row" onRowSave={() => {}}>
        <Toolbar>
          <Search />
        </Toolbar>
        <Column value="id" label="Id" rowHeader />
        <Column value="name" label="Name" edit="text" />
        <Column value="note" label="A rather long note heading" edit="text" />
        <Column value="qty" label="Qty" edit="number" />
      </Table>
    </div>
  );
}

function Selected() {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={{ width: 400 }}>
      <Table aria-label="Selected" selectable>
        <Column value="name" label="Depot" rowHeader pin="start" />
        <Column value="note" label="Note" />
      </Table>
    </div>
  );
}

/* A detail with a list reaching out below it, one wider than the view, and a table of its own. */
function Details() {
  const { Table, Column, RowDetail } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <div style={{ width: 600, marginBottom: 80 }}>
      <Table aria-label="Details">
        <Column value="id" label="Id" rowHeader />
        <Column value="name" label="Name" />
        <RowDetail>
          {(r) =>
            r.id === "FP-1001" ? (
              <div style={{ position: "relative" }}>
                <p style={{ margin: 0 }}>Short</p>
                <div data-testid="list" style={{ position: "absolute", top: "100%", left: 0, width: 100, height: 60, background: "Canvas", zIndex: 9 }}>
                  List
                </div>
              </div>
            ) : (
              <div style={{ width: 1200 }}>Wide</div>
            )
          }
        </RowDetail>
      </Table>
    </div>
  );
}

function Inner() {
  const { Table, Column, RowActions, Action } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <Table aria-label="Inner" selectable>
      <Column value="name" label="Depot" rowHeader />
      <Column value="qty" label="Qty" />
      <RowActions>
        <Action onSelect={() => {}}>Open</Action>
      </RowActions>
    </Table>
  );
}

function Outer() {
  const { Table, Column, RowDetail } = useTable(ROWS.slice(0, 1), { rowKey: (r) => r.id });
  return (
    <div style={{ width: 700 }}>
      <Table aria-label="Outer">
        <Column value="id" label="Id" rowHeader resizable />
        <Column value="name" label="Name" resizable />
        <RowDetail>{() => <Inner />}</RowDetail>
      </Table>
    </div>
  );
}

const FIXTURES: Record<string, () => React.ReactNode> = {
  narrow: () => (
    <>
      <Narrow name="Tools300" width={300} />
      <Narrow name="Tools260" width={260} />
      <Narrow name="Callers" width={340} callers />
    </>
  ),
  flex: () => <Flexing />,
  draft: () => <Draft />,
  selected: () => <Selected />,
  details: () => <Details />,
  outer: () => <Outer />,
};

createRoot(document.getElementById("root")!).render(FIXTURES[new URLSearchParams(location.search).get("show")!]!());
