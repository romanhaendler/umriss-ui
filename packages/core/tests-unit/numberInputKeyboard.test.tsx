// @vitest-environment jsdom
/* The keyboard a NumberInput asks for: the text keyboard while a negative value
   is allowed (it has the minus key a phone's number pad lacks), the number pad
   otherwise, and a caller's own inputMode over both. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NumberInput } from "../src";

afterEach(cleanup);

const inputMode = (props: Record<string, unknown>) => {
  cleanup();
  render(<NumberInput aria-label="Value" value={null} onValueChange={vi.fn()} {...props} />);
  return screen.getByRole("textbox", { name: "Value" }).getAttribute("inputmode");
};

describe("NumberInput - inputmode", () => {
  it("asks for the text keyboard while min is unset", () => {
    expect(inputMode({})).toBe("text");
  });

  it("asks for the text keyboard for a minimum below zero", () => {
    expect(inputMode({ min: -10 })).toBe("text");
  });

  it("keeps the number pad for a minimum of zero", () => {
    expect(inputMode({ min: 0 })).toBe("decimal");
  });

  it("keeps the integer pad for a minimum of zero without decimals", () => {
    expect(inputMode({ min: 0, decimals: 0 })).toBe("numeric");
  });

  it("asks for the text keyboard for integers while min is unset", () => {
    expect(inputMode({ decimals: 0 })).toBe("text");
  });

  it("lets the caller's inputMode win in every case", () => {
    expect(inputMode({ inputMode: "numeric" })).toBe("numeric");
    expect(inputMode({ inputMode: "numeric", min: -10 })).toBe("numeric");
    expect(inputMode({ inputMode: "decimal", min: 0, decimals: 0 })).toBe("decimal");
  });
});

describe("NumberInput - the arrow keys", () => {
  it("step the value and leave the caret where it is", () => {
    render(<NumberInput aria-label="Value" defaultValue={1} />);
    const input = screen.getByRole("textbox", { name: "Value" }) as HTMLInputElement;
    // fireEvent answers false for a default that was prevented.
    expect(fireEvent.keyDown(input, { key: "ArrowUp" })).toBe(false);
    expect(input.value).toBe("2");
  });
});

describe("NumberInput - steppers at a bound", () => {
  it("offer no step beyond it", () => {
    const enabled = (value: number) => {
      cleanup();
      render(<NumberInput aria-label="Value" defaultValue={value} min={0} max={5} steppers />);
      return screen.getAllByRole("button").map((button) => !(button as HTMLButtonElement).disabled);
    };
    expect(enabled(0).filter(Boolean)).toHaveLength(1);
    expect(enabled(3).filter(Boolean)).toHaveLength(2);
    expect(enabled(5).filter(Boolean)).toHaveLength(1);
    // A press on a stepper leaves the focus and the selection alone.
    expect(fireEvent.pointerDown(screen.getAllByRole("button")[0]!, { button: 2 })).toBe(false);
  });
});
