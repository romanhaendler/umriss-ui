// @vitest-environment jsdom
/* What happens when something leaves while an overlay stands: the dialog's
   opener, the popover's anchor, a menu's focused entry - and what a tooltip
   says about an empty content and about a focus given back. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { useRef, useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Popover } from "../src/components/Popover/Popover";
import { Menu, MenuItem } from "../src/components/Menu/Menu";
import { Modal } from "../src/components/Modal";
import { Tooltip } from "../src/components/Tooltip/Tooltip";
import { Button } from "../src/components/Button";

const click = (name: string) => {
  const button = screen.getByRole("button", { name });
  act(() => button.focus());
  fireEvent.click(button);
};
const escape = () => fireEvent.keyDown(document.activeElement!, { key: "Escape" });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a dialog whose opener is gone", () => {
  function Chain() {
    const [step, setStep] = useState<"none" | "edit" | "delete">("none");
    return (
      <>
        <button onClick={() => setStep("edit")}>Edit</button>
        {/* With an exit, the second dialog opens while this one still stands. */}
        <Modal open={step === "edit"} onClose={() => setStep("none")} aria-label="Edit" style={{ "--u-duration-exit": "20ms" } as React.CSSProperties}>
          <button onClick={() => setStep("delete")}>Delete…</button>
        </Modal>
        <Modal open={step === "delete"} onClose={() => setStep("none")} aria-label="Delete">
          <button>Keep</button>
        </Modal>
      </>
    );
  }

  it("gives the focus to what opened the opener's dialog", async () => {
    render(<Chain />);
    click("Edit");
    click("Delete…");
    await act(() => new Promise((done) => setTimeout(done, 60)));
    escape();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Edit" }));
  });

  function FromPopover() {
    const anchorRef = useRef<HTMLButtonElement>(null);
    const [panel, setPanel] = useState(false);
    const [dialog, setDialog] = useState(false);
    return (
      <>
        <button ref={anchorRef} onClick={() => setPanel(true)}>
          Filter
        </button>
        <Popover open={panel} onOpenChange={setPanel} anchorRef={anchorRef} aria-label="Filter">
          <button
            onClick={() => {
              setPanel(false);
              setDialog(true);
            }}
          >
            Save the view
          </button>
        </Popover>
        <Modal open={dialog} onClose={() => setDialog(false)} aria-label="Save">
          <button>Name it</button>
        </Modal>
      </>
    );
  }

  it("gives it to the anchor of the popover that closed", () => {
    render(<FromPopover />);
    click("Filter");
    click("Save the view");
    escape();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Filter" }));
  });

  function Row() {
    const [row, setRow] = useState(true);
    const [dialog, setDialog] = useState(false);
    return (
      <>
        <button>Before</button>
        {row && <button onClick={() => setDialog(true)}>Delete row</button>}
        <Modal open={dialog} onClose={() => setDialog(false)} aria-label="Delete">
          <button
            onClick={() => {
              setRow(false);
              setDialog(false);
            }}
          >
            Yes
          </button>
        </Modal>
      </>
    );
  }

  it("else gives it to the tab stop before the opener", () => {
    render(<Row />);
    click("Delete row");
    click("Yes");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Before" }));
  });
});

describe("Popover - the anchor leaves the page", () => {
  it("asks to close", async () => {
    const onOpenChange = vi.fn();
    function Gone({ row }: { row: boolean }) {
      const anchorRef = useRef<HTMLButtonElement>(null);
      return (
        <>
          {row && <button ref={anchorRef}>Row</button>}
          <Popover open onOpenChange={onOpenChange} anchorRef={anchorRef} aria-label="Details">
            <button>In it</button>
          </Popover>
        </>
      );
    }
    const { rerender } = render(<Gone row />);
    await act(async () => rerender(<Gone row={false} />));
    expect(onOpenChange).toHaveBeenCalledWith(false, "clipped");
    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });
});

describe("Menu - the focused entry goes", () => {
  it("gives the focus to the one in its place", async () => {
    function Live({ entries }: { entries: string[] }) {
      return (
        <Menu trigger={<Button>Actions</Button>}>
          {entries.map((entry) => (
            <MenuItem key={entry}>{entry}</MenuItem>
          ))}
        </Menu>
      );
    }
    const { rerender } = render(<Live entries={["One", "Two", "Three"]} />);
    click("Actions");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Two" }));
    await act(async () => rerender(<Live entries={["One", "Three"]} />));
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Three" }));
    await act(async () => rerender(<Live entries={["One"]} />));
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "One" }));
  });
});

describe("Tooltip", () => {
  const hover = (content: React.ReactNode) => {
    vi.useFakeTimers();
    render(
      <Tooltip content={content} delay={0}>
        <button>Trigger</button>
      </Tooltip>,
    );
    fireEvent.pointerEnter(screen.getByRole("button"), { pointerType: "mouse" });
    act(() => void vi.advanceTimersByTime(10));
  };

  it.each([["an empty string", ""], ["false", false]])("shows none for %s", (_, content) => {
    hover(content);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("says nothing about a focus a closing dialog gives back", () => {
    /* jsdom has no heuristics: every focus is the keyboard's here. */
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector: string) {
      return selector === ":focus-visible" ? true : matches.call(this, selector);
    });
    vi.useFakeTimers();
    function Opener() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Tooltip content="Opens the settings" delay={0}>
            <button onClick={() => setOpen(true)}>Settings</button>
          </Tooltip>
          <Modal open={open} onClose={() => setOpen(false)} aria-label="Settings">
            <button>Inside</button>
          </Modal>
        </>
      );
    }
    render(<Opener />);
    const trigger = screen.getByRole("button", { name: "Settings" });
    click("Settings");
    escape();
    act(() => void vi.advanceTimersByTime(10));
    expect(document.activeElement).toBe(trigger);
    expect(screen.queryByRole("tooltip")).toBeNull();

    /* A focus by Tab shows it as before. */
    act(() => trigger.blur());
    act(() => trigger.focus());
    act(() => void vi.advanceTimersByTime(10));
    expect(screen.queryByRole("tooltip")).not.toBeNull();
  });
});
