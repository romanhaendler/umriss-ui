// @vitest-environment jsdom
/* The focus of a removed row rests on another cell, which ignores what was being typed - until the reader comes to it. */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { useTable } from "../src";
import type { Table } from "../src";

const ROWS = ["r1", "r2", "r3", "r4"].map((id) => ({ id, name: `Name ${id}` }));
let table: Table<(typeof ROWS)[number]>;

function Names({ rows }: { rows: typeof ROWS }) {
  const t = useTable(rows, { rowKey: (r) => r.id });
  useEffect(() => {
    table = t;
  });
  const { Table: Frame, Column } = t;
  return (
    <>
      <button type="button">Elsewhere</button>
      <Frame grid aria-label="Names" onCellEdit={() => {}}>
        <Column value="name" label="Name" edit="text" rowHeader />
      </Frame>
    </>
  );
}

const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

describe("The resting cell", () => {
  let resting: HTMLElement;
  beforeEach(() => {
    const view = render(<Names rows={ROWS} />);
    act(() => document.querySelector<HTMLElement>('tr[data-motion="r3"] > *')!.focus());
    view.rerender(<Names rows={ROWS.filter((r) => r.id !== "r3")} />);
    resting = document.activeElement as HTMLElement;
    expect(resting.textContent).toBe("Name r4");
    press("Enter");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("answers again once the focus has left the table and come back", () => {
    act(() => screen.getByRole("button", { name: "Elsewhere" }).focus());
    act(() => resting.focus());
    press("Enter");
    expect(screen.getByRole("textbox")).toBeDefined();
  });

  it("answers after focusCell onto it", () => {
    act(() => void table.focusCell("r4", "name"));
    press("Enter");
    expect(screen.getByRole("textbox")).toBeDefined();
  });

  it.each(["F5", "F12", "ContextMenu"])("leaves %s to the browser", (key) => {
    expect(press(key)).toBe(true);
  });

  it.each(["x", " ", "Enter", "F2", "Delete", "Backspace"])("keeps %j", (key) => {
    expect(press(key)).toBe(false);
  });
});
