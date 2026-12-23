// @vitest-environment jsdom
/* A column's first sort takes its own direction; the cycle goes on from there. */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DEFAULT_WORDING } from "@umriss-ui/core";
import { useTable } from "../src";
import type { Table } from "../src";

interface Item {
  id: string;
  cost: number;
}
const ITEMS: Item[] = [
  { id: "a", cost: 2 },
  { id: "b", cost: 3 },
  { id: "c", cost: 1 },
];

let current: Table<Item> | null = null;
const capture = (t: Table<Item>) => {
  current = t;
};

function List() {
  const t = useTable(ITEMS, { rowKey: (r) => r.id });
  capture(t);
  const { Table: Frame, Column, VerdictColumn } = t;
  return (
    <Frame aria-label="Items">
      <Column value="id" label="Item" rowHeader />
      <Column value="cost" label="Cost" firstSort="desc" />
      <VerdictColumn id="check" label="Check" value={(r) => r.cost} limits={{ limits: [{ value: 2, side: "upper", severity: "alarm" }] }} firstSort="desc" />
    </Frame>
  );
}

const head = (name: string) => screen.getByRole("columnheader", { name: new RegExp(name) });
const click = (name: string, shiftKey = false) => fireEvent.click(screen.getByRole("button", { name: new RegExp(name) }), { shiftKey });
const sort = () => current!.sort.map((l) => `${l.column} ${l.direction}`);
const said = async () => {
  await act(() => new Promise((resolve) => setTimeout(resolve, 150)));
  return document.body.textContent;
};

describe("firstSort", () => {
  it("the first click takes it, the second turns it, and aria-sort and the announcement name it", async () => {
    render(<List />);
    click("Cost");
    expect(sort()).toEqual(["cost desc"]);
    expect(head("Cost").getAttribute("aria-sort")).toBe("descending");
    expect(await said()).toContain(DEFAULT_WORDING.sortedDescending("Cost"));
    click("Cost");
    expect(sort()).toEqual(["cost asc"]);
    expect(head("Cost").getAttribute("aria-sort")).toBe("ascending");
    click("Cost");
    expect(sort()).toEqual(["cost desc"]);
  });

  it("with Shift: appends in it, turns, takes out", () => {
    render(<List />);
    click("Item");
    click("Cost", true);
    expect(sort()).toEqual(["id asc", "cost desc"]);
    click("Cost", true);
    expect(sort()).toEqual(["id asc", "cost asc"]);
    click("Cost", true);
    expect(sort()).toEqual(["id asc"]);
  });

  it("t.toggleSort follows the same rule, and a verdict column passes it on", () => {
    render(<List />);
    act(() => current!.toggleSort("cost"));
    expect(sort()).toEqual(["cost desc"]);
    act(() => current!.toggleSort("check"));
    expect(sort()).toEqual(["check desc"]);
  });
});
