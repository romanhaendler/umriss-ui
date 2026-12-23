// @vitest-environment jsdom
/* A row that leads to a page of its own (ADR-0084). */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTable } from "../src";
import { addressOf } from "../src/rowLink";
import type { TableProps } from "../src";

interface Order {
  id: string;
  name: string;
  state: string;
}

const ORDERS: Order[] = [
  { id: "1", name: "Alpha", state: "open" },
  { id: "2", name: "Beta", state: "draft" },
];

const href = (o: Order) => (o.state === "draft" ? undefined : `#order-${o.id}`);

function Orders({ header = true, ...props }: Partial<TableProps<Order, string>> & { header?: boolean }) {
  const { Table, Column } = useTable(ORDERS, { rowKey: (o) => o.id });
  return (
    <Table aria-label="Orders" rowHref={href} {...props}>
      <Column value="name" label="Name" rowHeader={header} />
      <Column value="state" label="State" />
      <Column value="id" label="Act" children={() => <button type="button">Act</button>} />
    </Table>
  );
}

/* Clicks that reach the row's link, with their modifiers; no navigation. */
function followed() {
  const clicks: MouseEvent[] = [];
  screen.getByRole("link", { name: "Alpha" }).addEventListener("click", (event) => {
    event.preventDefault();
    clicks.push(event);
  });
  return clicks;
}

const cell = () => screen.getByText("open");

afterEach(() => {
  window.getSelection()?.removeAllRanges();
  vi.restoreAllMocks();
});

describe("rowHref", () => {
  it("makes the row header a link named by the row; a row without an address stays plain", () => {
    render(<Orders />);
    expect(screen.getByRole("link", { name: "Alpha" }).getAttribute("href")).toBe("#order-1");
    expect(screen.queryByRole("link", { name: "Beta" })).toBeNull();
    expect(screen.getByText("draft").closest("tr")!.hasAttribute("data-link")).toBe(false);
  });

  it("holds the press that would select: with Shift, Ctrl or Cmd and in a row with an address only", () => {
    render(<Orders />);
    for (const key of ["shiftKey", "ctrlKey", "metaKey"]) expect(fireEvent.mouseDown(cell(), { [key]: true })).toBe(false);
    expect(fireEvent.mouseDown(cell())).toBe(true);
    expect(fireEvent.mouseDown(screen.getByText("draft"), { ctrlKey: true })).toBe(true);
  });

  it("passes a click elsewhere in the row on to the link, with its modifiers", () => {
    render(<Orders />);
    const clicks = followed();
    fireEvent.click(cell(), { ctrlKey: true, shiftKey: true });
    fireEvent.click(cell(), { metaKey: true, altKey: true });
    expect(clicks.map((c) => [c.ctrlKey, c.metaKey, c.shiftKey, c.altKey])).toEqual([
      [true, false, true, false],
      [false, true, false, true],
    ]);
  });

  it("opens the tab itself for a modified click no handler takes", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<Orders />);
    fireEvent.click(cell(), { metaKey: true });
    expect(open).toHaveBeenCalledWith(expect.stringMatching(/#order-1$/), "_blank", "noopener");
  });

  it("leaves a click on a control, on the link and in a plain row alone", () => {
    render(<Orders />);
    const clicks = followed();
    fireEvent.click(screen.getAllByText("Act", { selector: "button" })[0]!);
    fireEvent.click(screen.getByText("draft"));
    fireEvent.click(screen.getByRole("link", { name: "Alpha" }));
    expect(clicks).toHaveLength(1);
  });

  it("opens a new tab with the middle button", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<Orders />);
    fireEvent(cell(), new MouseEvent("auxclick", { bubbles: true, button: 1 }));
    expect(open).toHaveBeenCalledWith(expect.stringMatching(/#order-1$/), "_blank", "noopener");
  });

  it("does nothing on a click that ends a text selection in the row", () => {
    render(<Orders />);
    const clicks = followed();
    window.getSelection()!.selectAllChildren(cell());
    fireEvent.click(cell());
    expect(clicks).toHaveLength(0);
  });

  it("makes no link of an unsafe address", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    render(<Orders rowHref={() => "javascript:alert(1)"} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("unsafe scheme"));
  });

  /* The same two lists as core's own test of its links: the two filters agree. */
  it.each(["https://a.test/x", "http://a.test", "mailto:a@b.test", "tel:+4930", "/path", "../up", "#frag", "page.html"])("follows %s", (to) => {
    expect(addressOf(() => to, {})).toBe(to);
  });
  it.each(["javascript:alert(1)", "JaVaScRiPt:alert(1)", " javascript:alert(1)", "java\tscript:alert(1)", "vbscript:x", "data:text/html,<b>x</b>"])("refuses %s", (to) => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(addressOf(() => to, {})).toBeUndefined();
  });

  it("hands the link to renderRowLink", () => {
    render(<Orders renderRowLink={(props, order) => <a {...props} data-routed={order.id} />} />);
    expect(screen.getByRole("link", { name: "Alpha" }).getAttribute("data-routed")).toBe("1");
  });

  it("keeps the button on rows without an address beside onCurrentRowChange, and says so once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const on = vi.fn();
    render(<Orders onCurrentRowChange={on} />);
    followed();
    fireEvent.click(cell());
    expect(on).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Beta" }));
    expect(on).toHaveBeenCalledWith("2", ORDERS[1]);
    expect(warn.mock.calls.filter((c) => String(c[0]).includes("both given"))).toHaveLength(1);
  });

  it("does not report a row that gained an address", () => {
    const on = vi.fn();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { rerender } = render(<Orders rowHref={() => undefined} onCurrentRowChange={on} />);
    rerender(<Orders onCurrentRowChange={on} />);
    const clicks = followed();
    fireEvent.click(cell());
    expect(clicks).toHaveLength(1);
    expect(on).not.toHaveBeenCalled();
  });

  it("leaves rows plain where their header is grouped by", () => {
    function Grouped() {
      const { Table, Column } = useTable(ORDERS, { rowKey: (o) => o.id, defaultGrouping: ["name"] });
      return (
        <Table aria-label="Orders" rowHref={href}>
          <Column value="name" label="Name" rowHeader groupable />
          <Column value="state" label="State" />
        </Table>
      );
    }
    const { container } = render(<Grouped />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.querySelector("[data-link]")).toBeNull();
  });

  it("in an editable header Enter goes to the link and F2 edits", () => {
    function Editable() {
      const { Table, Column } = useTable(ORDERS, { rowKey: (o) => o.id });
      return (
        <Table aria-label="Orders" grid rowHref={href} onCellEdit={() => undefined}>
          <Column value="name" label="Name" rowHeader edit="text" />
          <Column value="state" label="State" />
        </Table>
      );
    }
    render(<Editable />);
    const link = screen.getByRole("link", { name: "Alpha" });
    const header = link.closest("th")!;
    header.focus();
    fireEvent.keyDown(header, { key: "Enter" });
    expect(document.activeElement).toBe(link);
    fireEvent.keyDown(link, { key: "Escape" });
    fireEvent.keyDown(header, { key: "F2" });
    expect(screen.getByLabelText("Edit Name: Alpha")).toBeTruthy();
  });

  it("on a tree's branch Enter reaches the fold and leaves the link a tab stop beside it", () => {
    const tree = [{ ...ORDERS[0]!, parts: [ORDERS[1]!] }];
    function Tree() {
      const { Table, Column } = useTable<Order & { parts?: Order[] }>(tree, { rowKey: (o) => o.id, childRows: (o) => o.parts });
      return (
        <Table aria-label="Orders" grid rowHref={href} onCellEdit={() => undefined}>
          <Column value="name" label="Name" rowHeader edit="text" />
          <Column value="state" label="State" />
        </Table>
      );
    }
    render(<Tree />);
    const link = screen.getByRole("link", { name: "Alpha" });
    const header = link.closest("th")!;
    act(() => header.focus());
    fireEvent.keyDown(header, { key: "Enter" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /under Alpha/ }));
    expect(link.tabIndex).toBe(0);
  });

  it("warns without a row header", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    render(<Orders header={false} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("row header"));
  });

  it("in grid mode adds no tab stop, and Enter on the cell moves to the link", () => {
    render(<Orders grid />);
    const link = screen.getByRole("link", { name: "Alpha" });
    expect(link.tabIndex).toBe(-1);
    const header = link.closest("th")!;
    header.focus();
    fireEvent.keyDown(header, { key: "Enter" });
    expect(document.activeElement).toBe(link);
  });
});
