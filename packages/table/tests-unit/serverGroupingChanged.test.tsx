// @vitest-environment jsdom
/* A fold and a chosen group name groups of the grouping they were made under. Another grouping - fixed by the
   application, or set with the view - leaves neither in the request. */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Toolbar, groupPath, useTable } from "../src";
import type { ServerGroup, Table, TableRequest } from "../src";

interface Row {
  id: string;
  status: string;
  line: string;
}

const rows: Row[] = [{ id: "a", status: "open", line: "L1" }];
const groups: ServerGroup[] = [{ path: ["open"], count: 30, at: 0 }];

const onRequest = vi.fn<(request: TableRequest) => void>();
const asked = () => onRequest.mock.calls.at(-1)![0];
let current: Table<Row>;
const capture = (t: Table<Row>) => {
  current = t;
};

function Server({ grouping = "status", fixed = false }: { grouping?: string; fixed?: boolean }) {
  const t = useTable(rows, { rowKey: (r) => r.id, server: true, rowCount: 30, pageSize: 10, defaultGrouping: [grouping], onRequest, groups });
  capture(t);
  const { Table: Frame, Column } = t;
  return (
    <Frame selectable aria-label="Orders" groupable={fixed ? false : undefined}>
      <Toolbar />
      <Column value="id" label="Id" rowHeader />
      <Column value="status" label="Status" />
      <Column value="line" label="Line" />
    </Frame>
  );
}

const fold = () => fireEvent.click(document.querySelector("[data-fold-path]")!);

describe("another grouping in server mode", () => {
  it("that the application fixes leaves no fold of the old one", () => {
    const { rerender } = render(<Server fixed />);
    fold();
    expect(asked().folded).toEqual([groupPath(["open"])]);
    rerender(<Server fixed grouping="line" />);
    expect(asked()).toMatchObject({ grouping: ["line"], folded: [] });
  });

  it("set with the view ends the chosen group", () => {
    render(<Server />);
    fireEvent.click(screen.getByRole("checkbox", { name: /open/i }));
    expect(screen.getByText(/30 selected/i)).toBeTruthy();
    act(() => current.setView({ grouping: ["line"] }));
    expect(screen.queryByText(/30 selected/i)).toBeNull();
  });

  it("set with a view that holds folds keeps those", () => {
    render(<Server />);
    act(() => current.setView({ grouping: ["line"], folded: [groupPath(["L1"])] }));
    expect(asked()).toMatchObject({ grouping: ["line"], folded: [groupPath(["L1"])] });
  });
});
