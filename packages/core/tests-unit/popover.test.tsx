// @vitest-environment jsdom
/* Popover behaviour (popover-seam). The position is not tested here - jsdom
   has no layout; position.test.ts does that. What counts here is what a
   person observes: is the surface there, where does the focus sit, what does
   the role report. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Popover } from "../src/components/Popover/Popover";
import { FormField, useFormField } from "../src/components/FormField";

function Setup({
  restoreFocus = true,
  withOutside = false,
}: {
  restoreFocus?: boolean;
  withOutside?: boolean;
}) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const outsideRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button ref={anchorRef} onClick={() => setOpen(true)}>
        Trigger
      </button>
      <button ref={outsideRef}>Clear</button>
      <button>Elsewhere</button>
      <Popover
        open={open}
        onOpenChange={setOpen}
        anchorRef={anchorRef}
        insideRefs={withOutside ? [outsideRef] : undefined}
        restoreFocus={restoreFocus}
        role="dialog"
        aria-label="Example surface"
      >
        <p>Content</p>
      </Popover>
    </div>
  );
}

describe("Popover – dismissing", () => {
  it("shows the surface with its role and name", () => {
    render(<Setup />);
    const surface = screen.getByRole("dialog", { name: "Example surface" });
    expect(surface).toBeTruthy();
    expect(surface.textContent).toContain("Content");
  });

  it("closes on a pointer press outside", () => {
    render(<Setup />);
    fireEvent.mouseDown(screen.getByText("Elsewhere"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("hands the panel's focus to the trigger on a press that takes none itself", () => {
    render(<Setup />);
    const elsewhere = screen.getByText("Elsewhere");
    elsewhere.addEventListener("mousedown", (event) => event.preventDefault());
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
    fireEvent.mouseDown(elsewhere);
    expect(document.activeElement).toBe(screen.getByText("Trigger"));
  });

  it("does not close on a pointer press on the trigger", () => {
    render(<Setup />);
    fireEvent.mouseDown(screen.getByText("Trigger"));
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });

  it("does not close on a pointer press on an element declared as inside", () => {
    render(<Setup withOutside />);
    fireEvent.mouseDown(screen.getByText("Clear"));
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });

  it("does not close on a pointer press into the surface itself", () => {
    render(<Setup />);
    fireEvent.mouseDown(screen.getByText("Content"));
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });
});

describe("Popover – Escape and focus", () => {
  it("closes on Escape and gives the focus back to the trigger", () => {
    render(<Setup />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Trigger"));
  });

  /* The same key is the close request of a <dialog>: without the default
     prevented, a menu in a modal took the modal down with it. */
  it("keeps Escape to itself", () => {
    render(<Setup />);
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    fireEvent(document, escape);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(escape.defaultPrevented).toBe(true);
  });

  it("does not give the focus back when that was declined", () => {
    render(<Setup restoreFocus={false} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).not.toBe(screen.getByText("Trigger"));
  });

  it("does not take the focus back on an outside click", () => {
    render(<Setup />);
    const elsewhere = screen.getByText("Elsewhere");
    fireEvent.mouseDown(elsewhere);
    expect(document.activeElement).not.toBe(screen.getByText("Trigger"));
  });
});

/* Form elements in the panel must not inherit the field id of
   the trigger. Before this, that was a rule to remember - and it was broken
   twice. Now the primitive carries it. */
describe("Popover – field context", () => {
  function Probe({ report }: { report: (id: string | null) => void }) {
    const field = useFormField();
    report(field?.id ?? null);
    return null;
  }

  it("resets the FormField context inside the panel", () => {
    const inPanel = vi.fn();
    const inField = vi.fn();

    function Case() {
      const anchorRef = useRef<HTMLButtonElement>(null);
      return (
        <FormField label="Period">
          <Probe report={inField} />
          <button ref={anchorRef}>Trigger</button>
          <Popover open onOpenChange={() => {}} anchorRef={anchorRef} aria-label="Surface">
            <Probe report={inPanel} />
          </Popover>
        </FormField>
      );
    }

    render(<Case />);
    expect(inField).toHaveBeenCalledWith(expect.any(String));
    expect(inPanel).toHaveBeenCalledWith(null);
  });
});

/* A portal at the body does not reach the top layer of a <dialog>; a menu in
   a modal landed behind the dialog because of that. The primitive therefore
   portals into the nearest <dialog> ancestor of the anchor. */
describe("Popover – portal target", () => {
  it("portals into the nearest dialog ancestor", () => {
    function Case() {
      const anchorRef = useRef<HTMLButtonElement>(null);
      return (
        <dialog open data-testid="dialog">
          <button ref={anchorRef}>Trigger</button>
          <Popover open onOpenChange={() => {}} anchorRef={anchorRef} role="menu" aria-label="Surface">
            <span>In the dialog</span>
          </Popover>
        </dialog>
      );
    }
    render(<Case />);
    const dialog = screen.getByTestId("dialog");
    expect(dialog.contains(screen.getByRole("menu", { name: "Surface" }))).toBe(true);
  });

  it("otherwise portals into the body", () => {
    render(<Setup />);
    const surface = screen.getByRole("dialog", { name: "Example surface" });
    expect(surface.parentElement).toBe(document.body);
  });
});

/* the panel unfolds from its trigger and leaves
   faster than it came. Under reduced motion the path is dropped, never the
   state change - the panel then appears and goes at once, but it appears. The
   exit token is set on every element, as in toast.test.tsx: jsdom loads no
   tokens.css. */
describe("Popover – motion", () => {
  let style: HTMLStyleElement | null = null;
  const exitToken = (ms: number) => {
    style = document.createElement("style");
    style.textContent = `* { --u-duration-exit-fast: ${ms}ms; }`;
    document.head.append(style);
  };
  afterEach(() => {
    style?.remove();
    style = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("carries its motion origin: below its trigger, aligned to the start, it grows from the top left", () => {
    render(<Setup />);
    expect(screen.getByRole("dialog").style.getPropertyValue("--_origin")).toBe("left top");
  });

  it("stays for its exit, inert, exactly as long as the token says", () => {
    vi.useFakeTimers();
    exitToken(100);
    render(<Setup />);
    fireEvent.keyDown(document, { key: "Escape" });
    const leaving = document.querySelector("[data-closing]");
    expect(leaving).not.toBeNull();
    expect(leaving?.hasAttribute("inert")).toBe(true);
    act(() => vi.advanceTimersByTime(99));
    expect(document.querySelector("[data-closing]")).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(document.querySelector("[data-closing]")).toBeNull();
  });

  it("is gone for assistive technology the moment it starts to leave", () => {
    vi.useFakeTimers();
    exitToken(100);
    render(<Setup />);
    fireEvent.keyDown(document, { key: "Escape" });
    // Still drawn for its fade, but no longer a dialog anybody can reach or read.
    expect(document.querySelector("[data-closing]")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => vi.advanceTimersByTime(100));
  });

  it("comes back whole when it is opened again during its exit", () => {
    vi.useFakeTimers();
    exitToken(100);
    render(<Setup />);
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByText("Trigger"));
    const surface = screen.getByRole("dialog");
    expect(surface.hasAttribute("data-closing")).toBe(false);
    expect(surface.hasAttribute("inert")).toBe(false);
    expect(surface.hasAttribute("aria-hidden")).toBe(false);
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });

  it("under reduced motion appears at once, visible, and goes at once", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) => ({ matches: query.includes("reduce"), media: query }) as MediaQueryList,
    );
    exitToken(100);
    render(<Setup />);
    expect(screen.getByRole("dialog").style.opacity).toBe("");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("Popover – the reason it reports for closing", () => {
  function Reasons(props: Partial<ComponentProps<typeof Popover>> & Pick<ComponentProps<typeof Popover>, "onOpenChange">) {
    const anchorRef = useRef<HTMLButtonElement>(null);
    return (
      <div>
        <button ref={anchorRef}>Trigger</button>
        <button>Elsewhere</button>
        <Popover open anchorRef={anchorRef} role="dialog" aria-label="Surface" {...props}>
          <button>Inside</button>
        </Popover>
      </div>
    );
  }

  it("names Escape", () => {
    const onOpenChange = vi.fn();
    render(<Reasons onOpenChange={onOpenChange} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false, "escape");
  });

  it("names a click outside", () => {
    const onOpenChange = vi.fn();
    render(<Reasons onOpenChange={onOpenChange} />);
    fireEvent.mouseDown(screen.getByText("Elsewhere"));
    expect(onOpenChange).toHaveBeenCalledWith(false, "outside");
  });

  it("names a scroll under hideOnScroll", () => {
    const onOpenChange = vi.fn();
    render(<Reasons onOpenChange={onOpenChange} hideOnScroll />);
    fireEvent.scroll(window);
    expect(onOpenChange).toHaveBeenCalledWith(false, "scroll");
  });

  it("names a Tab out of the panel", () => {
    const onOpenChange = vi.fn();
    render(<Reasons onOpenChange={onOpenChange} closeOnTabOut />);
    fireEvent.keyDown(screen.getByText("Inside"), { key: "Tab" });
    expect(onOpenChange).toHaveBeenCalledWith(false, "tab");
  });
});

describe("Popover – closed, it listens to nothing", () => {
  it("reports no dismissal for a press or a scroll after it has closed", () => {
    const onOpenChange = vi.fn();
    function Closable({ open }: { open: boolean }) {
      const anchorRef = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={anchorRef}>Trigger</button>
          <Popover open={open} onOpenChange={onOpenChange} anchorRef={anchorRef} hideOnScroll role="dialog" aria-label="Surface">
            <p>Content</p>
          </Popover>
        </>
      );
    }
    const { rerender } = render(<Closable open />);
    rerender(<Closable open={false} />);
    onOpenChange.mockClear();
    fireEvent.mouseDown(document.body);
    fireEvent.scroll(window);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe("Popover – Tab out by default", () => {
  function Panel({ onOpenChange, children }: { onOpenChange: (open: boolean) => void; children?: ReactNode }) {
    const anchorRef = useRef<HTMLButtonElement>(null);
    return (
      <div>
        <button ref={anchorRef}>Trigger</button>
        <Popover open onOpenChange={onOpenChange} anchorRef={anchorRef} role="dialog" aria-label="Outer">
          {children}
        </Popover>
      </div>
    );
  }

  function Nested() {
    const anchorRef = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(true);
    return (
      <>
        <button ref={anchorRef}>Inner trigger</button>
        <Popover open={open} onOpenChange={setOpen} anchorRef={anchorRef} role="dialog" aria-label="Inner">
          <button>Deep</button>
        </Popover>
      </>
    );
  }

  const tab = (name: string, shiftKey = false) => {
    const at = screen.getByRole("button", { name });
    act(() => at.focus());
    fireEvent.keyDown(at, { key: "Tab", shiftKey });
  };

  it("closes on a Tab past the last control, without asking", () => {
    const onOpenChange = vi.fn();
    render(<Panel onOpenChange={onOpenChange}><button>Inside</button></Panel>);
    tab("Inside");
    expect(onOpenChange).toHaveBeenCalledWith(false, "tab");
  });

  it("closes on a Tab from a panel that holds no control", () => {
    const onOpenChange = vi.fn();
    render(<Panel onOpenChange={onOpenChange}><p>Text</p></Panel>);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Tab" });
    expect(onOpenChange).toHaveBeenCalledWith(false, "tab");
  });

  it("counts a radio group as one stop at the panel's end", () => {
    const onOpenChange = vi.fn();
    render(
      <Panel onOpenChange={onOpenChange}>
        <input type="radio" name="d" aria-label="Compact" defaultChecked />
        <input type="radio" name="d" aria-label="Wide" />
      </Panel>,
    );
    const chosen = screen.getByRole("radio", { name: "Compact" });
    fireEvent.keyDown(chosen, { key: "Tab" });
    expect(onOpenChange).toHaveBeenCalledWith(false, "tab");
  });

  it("goes on from a nested panel's trigger, and closes both where it was the last control", () => {
    const onOpenChange = vi.fn();
    render(<Panel onOpenChange={onOpenChange}><Nested /></Panel>);
    tab("Deep");
    expect(screen.queryByRole("dialog", { name: "Inner" })).toBeNull();
    expect(onOpenChange).toHaveBeenCalledWith(false, "tab");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Trigger" }));
  });

  it("stays open on a Shift+Tab back from a nested panel to its trigger", () => {
    const onOpenChange = vi.fn();
    render(<Panel onOpenChange={onOpenChange}><Nested /></Panel>);
    tab("Deep", true);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Inner trigger" }));
  });
});
