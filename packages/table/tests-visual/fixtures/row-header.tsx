/* The fixture of row-header.spec.ts: a row header that is a button or a link, in a column with `flex`,
   with `width` and with neither, and one in a tree with `width` or at the end - combinations no example of the demo
   has side by side. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { useTable } from "../../src";

const ROWS = [{ id: "a", name: "Northfold depot", state: "Open" }];

const SIZES = { flex: { flex: 1, minWidth: 160 }, width: { width: 220 }, neither: {} };

function Header({ kind, size }: { kind: "button" | "link"; size: keyof typeof SIZES }) {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  const leads = kind === "button" ? { currentRow: "a", onCurrentRowChange: () => {} } : { rowHref: () => "#a" };
  return (
    <Table aria-label={`${kind} ${size}`} {...leads}>
      <Column value="name" label="Name" rowHeader align="end" {...SIZES[size]} />
      <Column value="state" label="State" />
    </Table>
  );
}

interface Place {
  id: string;
  name: string;
  places?: Place[];
}

const PLACES: Place[] = [{ id: "n", name: "North", places: [{ id: "n1", name: "Northfold depot" }] }];

function Tree({ align }: { align?: "end" }) {
  const { Table, Column } = useTable(PLACES, {
    rowKey: (p) => p.id,
    childRows: (p) => p.places,
    defaultBranches: 1,
  });
  return (
    <Table aria-label={align ? "tree end" : "tree width"}>
      <Column value="name" label="Name" rowHeader {...(align ? { align, flex: 1 } : { width: 220 })} />
      <Column value="id" label="Key" />
    </Table>
  );
}

createRoot(document.getElementById("root")!).render(
  <div style={{ width: 700 }}>
    {(["button", "link"] as const).flatMap((kind) =>
      (["flex", "width", "neither"] as const).map((size) => <Header key={kind + size} kind={kind} size={size} />),
    )}
    <Tree />
    <Tree align="end" />
  </div>,
);
