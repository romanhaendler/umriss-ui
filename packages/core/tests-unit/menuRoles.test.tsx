// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Menu, MenuItem } from "../src";

describe("MenuItem roles", () => {
  it("takes menuitemradio and menuitemcheckbox with aria-checked, and the keys reach them", () => {
    render(
      <Menu trigger={<button>Open</button>}>
        <MenuItem role="menuitemradio" aria-checked>One</MenuItem>
        <MenuItem role="menuitemradio" aria-checked={false}>Two</MenuItem>
        <MenuItem role="menuitemcheckbox" aria-checked={false}>Three</MenuItem>
        <MenuItem>Four</MenuItem>
      </Menu>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("menuitemradio", { name: "One" }).getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("menuitemradio", { name: "One" }));
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Four" }));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(screen.getByRole("menuitemcheckbox", { name: "Three" }));
    // The page keys go to the ends, and neither scrolls the page.
    expect(fireEvent.keyDown(document.activeElement!, { key: "PageUp" })).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("menuitemradio", { name: "One" }));
    expect(fireEvent.keyDown(document.activeElement!, { key: "PageDown" })).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Four" }));
  });
});

describe("Menu keys", () => {
  it("move the focus and not the page behind the menu", () => {
    render(
      <Menu trigger={<button>Open</button>}>
        <MenuItem>One</MenuItem>
        <MenuItem>Two</MenuItem>
      </Menu>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    for (const key of ["ArrowDown", "ArrowUp", "Home", "End", "t"]) {
      // fireEvent answers false for a default that was prevented.
      expect(fireEvent.keyDown(document.activeElement!, { key }), key).toBe(false);
    }
  });
});
