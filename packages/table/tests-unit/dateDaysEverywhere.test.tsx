// @vitest-environment jsdom
/* A date column without a format whose values are all days writes days wherever it writes a value: the cells,
   the group lines, the footer, the list filter, the condition's tag and a row's name. */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Toolbar, useTable } from "../src";
import type { Table } from "../src";

const day = (d: number) => new Date(2026, 2, d);
const ROWS = [
  { id: "a", due: day(3), done: day(3), n: 1 },
  { id: "b", due: day(17), done: day(17), n: 2 },
  { id: "c", due: day(17), done: day(20), n: 3 },
];

let current: Table<(typeof ROWS)[number]> | null = null;
const capture = (t: Table<(typeof ROWS)[number]>) => {
  current = t;
};

function List() {
  const t = useTable(ROWS, { rowKey: (r) => r.id, defaultGrouping: "due" });
  capture(t);
  const { Table: Frame, Column } = t;
  return (
    <Frame selectable aria-label="Jobs">
      <Toolbar />
      <Column value="due" label="Due" aggregate="min" />
      <Column value="done" label="Done" rowHeader filter="list" aggregate="range" />
      <Column value="n" label="N" aggregate="sum" />
    </Frame>
  );
}

const TIME = /\d\d:\d\d/;

describe("a date column of days", () => {
  it("writes no time in the group lines, the footer and a row's name", () => {
    const { container } = render(<List />);
    expect(container.querySelector("table")!.textContent).not.toMatch(TIME);
    const names = Array.from(container.querySelectorAll("[aria-label]"), (e) => e.getAttribute("aria-label")!);
    expect(names.filter((n) => TIME.test(n))).toEqual([]);
  });

  it("writes no time in the list filter's options and the condition's tag", () => {
    render(<List />);
    fireEvent.click(screen.getByRole("button", { name: "Filter Done" }));
    expect(screen.getByRole("dialog").textContent).not.toMatch(TIME);
    act(() => current!.setFilter("done", [day(3)]));
    expect(document.body.textContent).not.toMatch(TIME);
  });
});
