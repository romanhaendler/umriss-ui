/* The fixture of features-typing.spec.ts: a grid that is typed into while its rows move - reloaded from a
   server after every save (`?case=server`), re-sorted in a virtual window (`virtual`), updated in place
   (`plain`, the default). `window.log` holds what the table reported. */

import "@umriss-ui/core/styles.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { LanguageProvider, formatsFor } from "@umriss-ui/core";
import { GERMAN_WORDING } from "@umriss-ui/core/wording/de";
import { Pagination, useTable } from "../../src";

const query = new URLSearchParams(location.search);
const kind = query.get("case") ?? "plain";
const rowMode = query.has("row");

interface Order {
  id: string;
  name: string;
  qty: number;
  at: Date;
}

const rows = (n: number): Order[] => Array.from({ length: n }, (_, i) => ({ id: `R${i + 1}`, name: `name ${i + 1}`, qty: query.has("formatted") ? (i + 1) * 1000 + 0.5 : (i + 1) * 10, at: new Date(2026, 2, 1, 9, 30) }));

declare global {
  interface Window {
    log: unknown[][];
    focusCell: (id: string, column: string) => boolean;
    move: (id: string, qty: number) => void;
    patch: (id: string, change: Partial<Order>) => void;
  }
}
window.log = [];

function Typing() {
  const [data, setData] = useState(() => rows(kind === "virtual" ? 300 : 8));
  const [loading, setLoading] = useState(false);
  const t = useTable(data, {
    rowKey: (r) => r.id,
    ...(kind === "virtual" ? { virtual: true, defaultSort: { column: "qty" as const, direction: "asc" as const } } : {}),
    ...(kind === "pages" ? { pageSize: 4 } : {}),
  });
  const { Table, Column } = t;
  const patch = (id: string, change: Partial<Order>) => setData((all) => all.map((r) => (r.id === id ? { ...r, ...change } : r)));
  useEffect(() => {
    window.focusCell = (id, column) => t.focusCell(id, column as never);
    window.patch = (id, change) => flushSync(() => patch(id, change));
    window.move = (id, qty) => window.patch(id, { qty });
  });
  /* A server: the save is answered, then the rows are asked for again, and they dim meanwhile. */
  const save = (id: string, change: Partial<Order>) => {
    if (kind !== "server") return patch(id, change);
    setTimeout(() => {
      setLoading(true);
      setTimeout(() => {
        patch(id, change);
        setLoading(false);
      }, 300);
    }, 50);
  };
  return (
    <Table
      aria-label="Typing"
      grid
      loading={loading}
      editMode={rowMode ? "row" : "cell"}
      maxHeight={kind === "virtual" ? "260px" : undefined}
      stickyHeader={kind === "virtual"}
      onCellEdit={(e) => {
        window.log.push([e.rowKey, e.columnId, e.value]);
        save(e.rowKey as string, { [e.columnId]: e.value });
      }}
      onRowSave={(e) => {
        window.log.push([e.rowKey, e.changes]);
        save(e.rowKey as string, e.changes as Partial<Order>);
      }}
    >
      <Column value="id" label="Id" rowHeader />
      <Column value="name" label="Name" edit="text" validate={query.has("validate") ? (v) => (String(v ?? "").length < 3 ? "Too short" : null) : undefined} />
      <Column value="qty" label="Quantity" edit="number" format={query.has("formatted") ? { decimals: 2 } : undefined} />
      <Column value="at" label="At" edit="dateTime" format="dateTime" />
      <Column id="day" value={(r) => r.at} label="Day" edit="date" format="date" />
      {kind === "pages" && <Pagination />}
    </Table>
  );
}

const german = query.has("de");
createRoot(document.getElementById("root")!).render(
  <LanguageProvider formats={formatsFor(german ? "de-DE" : "en-GB")} wording={german ? GERMAN_WORDING : {}}>
    <Typing />
  </LanguageProvider>,
);
