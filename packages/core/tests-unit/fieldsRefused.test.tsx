// @vitest-environment jsdom
/* A field reports only what its reader chose, and what it refuses or cannot do it leaves as it was. */

import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ColorPicker, Combobox, DatePicker, FileInput, FormField, MultiSelect, NumberInput, RangeSlider, Select, Slider } from "../src";

const input = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;
const type = (field: HTMLInputElement, value: string) => fireEvent.change(field, { target: { value } });

describe("DatePicker: a date typed in the panel", () => {
  const open = (onValueChange: (date: Date | null) => void) => {
    render(<DatePicker aria-label="d" clearable onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("button", { name: "d" }));
    act(() => input("Type a date").focus());
    type(input("Type a date"), "01/02/2026");
  };

  it.each(["Today", "Sunday, 8 February 2026"])("is not reported on the way to %s", (name) => {
    const onValueChange = vi.fn();
    open(onValueChange);
    // Cancelled, the press leaves the focus and with it the typed text where they are: no blur, no report.
    const key = screen.getByRole("button", { name });
    expect(fireEvent.mouseDown(key)).toBe(false);
    fireEvent.click(key);
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });
});
