// @vitest-environment jsdom
/* Tabs: one tab stop whatever the value says, the arrow keys without a
   modifier, and the line under the chosen tab. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Tab, TabList, Tabs } from "../src";

function Fixture({ value, offDisabled = false, first = "Open" }: { value: string; offDisabled?: boolean; first?: string }) {
  return (
    <Tabs value={value}>
      <TabList aria-label="Views">
        <Tab value="open">{first}</Tab>
        <Tab value="done" disabled={offDisabled}>
          Done
        </Tab>
        <Tab value="all">All</Tab>
      </TabList>
    </Tabs>
  );
}

const stops = () =>
  screen
    .getAllByRole("tab")
    .filter((tab) => tab.tabIndex === 0)
    .map((tab) => tab.textContent);

afterEach(() => vi.restoreAllMocks());

describe("Tabs", () => {
  it("keeps one tab stop where the value names no tab", () => {
    const { rerender } = render(<Fixture value="gone" />);
    expect(stops()).toEqual(["Open"]);
    rerender(<Fixture value="all" />);
    expect(stops()).toEqual(["All"]);
    rerender(<Fixture value="gone" />);
    expect(stops()).toEqual(["Open"]);
  });

  it("keeps one tab stop where the chosen tab is disabled", () => {
    const { rerender } = render(<Fixture value="done" offDisabled />);
    expect(stops()).toEqual(["Open"]);
    rerender(<Fixture value="done" />);
    expect(stops()).toEqual(["Done"]);
  });

  it("leaves Alt, Ctrl and Cmd with an arrow to the browser", () => {
    const change = vi.fn();
    render(
      <Tabs defaultValue="open" onValueChange={change}>
        <TabList aria-label="Views">
          <Tab value="open">Open</Tab>
          <Tab value="done">Done</Tab>
        </TabList>
      </Tabs>,
    );
    const open = screen.getByRole("tab", { name: "Open" });
    open.focus();
    for (const more of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
      expect(fireEvent.keyDown(open, { key: "ArrowRight", ...more })).toBe(true);
    }
    expect(change).not.toHaveBeenCalled();
  });

  it("moves the line when a label before the chosen tab grows", () => {
    // jsdom has no layout: a tab is as wide as its text.
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return (this.textContent?.length ?? 0) * 10;
    });
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
      let left = 0;
      for (let el = this.previousElementSibling; el; el = el.previousElementSibling) left += (el as HTMLElement).offsetWidth;
      return left;
    });
    const line = () => screen.getByRole("tablist").querySelector<HTMLElement>("span[aria-hidden]")!;
    const { rerender } = render(<Fixture value="done" />);
    expect(line().style.left).toBe("40px");
    rerender(<Fixture value="done" first="Open (10)" />);
    expect(line().style.left).toBe("90px");
  });
});
