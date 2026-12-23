// @vitest-environment jsdom
/* A panel or a popover in a portal is outside the element it hangs on in the DOM, but React still hands its
   keys to it. Those keys are the panel's: the head does not resize, the virtual rows do not walk. */

import { fireEvent, render, screen } from "@testing-library/react";
import { createPortal } from "react-dom";
import { describe, expect, it } from "vitest";
import { useTable } from "../src";
import type { Table } from "../src";

const ROWS = [
  { id: "a", name: "Pump 1" },
  { id: "b", name: "Pump 2" },
];

let current: Table<(typeof ROWS)[number]> | null = null;
const capture = (t: Table<(typeof ROWS)[number]>) => {
  current = t;
};

function Heads() {
  const t = useTable(ROWS, { rowKey: (r) => r.id });
  capture(t);
  const { Table: Frame, Column } = t;
  return (
    <Frame>
      <Column value="name" label="Pump" resizable width={120} filter="text" />
    </Frame>
  );
}

describe("Option and an arrow in a column's filter panel", () => {
  it.each(["ArrowRight", "ArrowLeft", "Home"])("%s is the field's and leaves the width", (key) => {
    render(<Heads />);
    fireEvent.click(screen.getByRole("button", { name: "Filter Pump" }));
    const field = screen.getByRole("dialog").querySelector("input")!;
    expect(fireEvent.keyDown(field, { key, altKey: true })).toBe(true);
    expect(current!.widths.name).toBe(120);
  });

  it("on the head's sort button still resizes", () => {
    render(<Heads />);
    fireEvent.keyDown(screen.getByRole("button", { name: "Pump" }), { key: "ArrowRight", altKey: true });
    expect(current!.widths.name).not.toBe(120);
  });
});

function Virtual() {
  const { Table: Frame, Column } = useTable(ROWS, { rowKey: (r) => r.id, virtual: true });
  return (
    <Frame maxHeight="100px">
      <Column value="name" label="Pump">
        {(name) => (
          <>
            {name}
            {createPortal(<input aria-label={`Note ${name}`} />, document.body)}
          </>
        )}
      </Column>
    </Frame>
  );
}

describe("An arrow in a popover a virtual row opened", () => {
  it.each(["ArrowDown", "End"])("%s is the field's", (key) => {
    render(<Virtual />);
    expect(fireEvent.keyDown(screen.getByLabelText("Note Pump 1"), { key })).toBe(true);
  });
});
