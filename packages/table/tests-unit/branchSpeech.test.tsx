// @vitest-environment jsdom
/* The words about a branch that loads stand only while they are true. */

import { expect, it } from "vitest";
import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { DEFAULT_WORDING as W } from "@umriss-ui/core";
import { useTable } from "../src";

type Entry = { id: string; name: string; entries?: Entry[] | null };
let answer!: { ok: (entries: Entry[]) => void; no: () => void; gone: () => void };

function Files() {
  const [tree, setTree] = useState<Entry[]>([{ id: "b", name: "Backups", entries: null }]);
  const { Table, Column } = useTable(tree, {
    rowKey: (e) => e.id,
    childRows: (e) => e.entries,
    onBranchOpen: () =>
      new Promise<void>((ok, no) => {
        answer = {
          ok: (entries) => {
            setTree([{ id: "b", name: "Backups", entries }]);
            ok();
          },
          no: () => no(new Error("The share is offline.")),
          gone: () => setTree([{ id: "a", name: "Archive" }]),
        };
      }),
  });
  return (
    <Table aria-label="Files">
      <Column value="name" label="Name" rowHeader />
    </Table>
  );
}

const spoken = () => Array.from(document.querySelectorAll('[role="status"], [aria-live="polite"]'), (e) => e.textContent).join("|");
const settle = (act_: () => void) => act(async () => act_());

it("goes with a failure, so that the next try is heard, and ends with the arrival", async () => {
  render(<Files />);
  await settle(() => void fireEvent.click(document.querySelector("tbody button")!));
  expect(spoken()).toContain(W.branchLoading("Backups"));
  await settle(() => answer.no());
  expect(spoken()).not.toContain(W.branchLoading("Backups"));
  await settle(() => void fireEvent.click(screen.getByRole("button", { name: /again/i })));
  expect(spoken()).toContain(W.branchLoading("Backups"));
  await settle(() => answer.ok([{ id: "b1", name: "Monday" }]));
  expect(spoken()).toContain(W.branchLoaded("Backups"));
});

it("goes with a row that leaves while it loads", async () => {
  render(<Files />);
  await settle(() => void fireEvent.click(document.querySelector("tbody button")!));
  await settle(() => answer.gone());
  expect(screen.queryByText("Backups")).toBeNull();
  expect(spoken()).not.toContain(W.branchLoading("Backups"));
});
