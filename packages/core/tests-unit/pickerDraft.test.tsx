// @vitest-environment jsdom
/* What a picker tells a caller that keeps a draft, before "Apply" or Enter. */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DatePicker, DateTimePicker } from "../src";

const value = new Date(2026, 2, 1, 9, 30);
const open = () => fireEvent.click(screen.getByRole("button", { expanded: false }));

describe("onDraftChange", () => {
  it("hears a typed hour, and on Escape the value the panel opened with", () => {
    const draft = vi.fn();
    render(<DateTimePicker value={value} onDraftChange={draft} />);
    open();
    expect(draft).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("spinbutton", { name: "Hour" }), { target: { value: "8" } });
    expect(draft).toHaveBeenLastCalledWith(new Date(2026, 2, 1, 8, 30));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(draft).toHaveBeenLastCalledWith(value);
  });

  it("hears a typed date, and `null` while the text is none", () => {
    const draft = vi.fn();
    render(<DatePicker value={new Date(2026, 2, 1)} onDraftChange={draft} />);
    open();
    const typed = screen.getByRole("textbox");
    fireEvent.change(typed, { target: { value: "05/03" } });
    expect(draft).toHaveBeenLastCalledWith(null);
    fireEvent.change(typed, { target: { value: "05/03/2026" } });
    expect(draft).toHaveBeenLastCalledWith(new Date(2026, 2, 5));
  });
});
