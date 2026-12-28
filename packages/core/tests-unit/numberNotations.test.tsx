// @vitest-environment jsdom
/* What a person types or pastes into a NumberInput, in five notations: it is
   read as meant, or it stays in the field, marked. Never as another number. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider, NumberInput, type NumberInputProps } from "../src";
import { formatsFor } from "../src/lib/language";

afterEach(cleanup);

/* [text, the number it is; null: not read, marked on leaving] */
type Case = readonly [string, number | null];

const TABLE: Record<string, readonly Case[]> = {
  "de-DE": [
    ["1234,5", 1234.5], ["1234.5", 1234.5], ["0.5", 0.5], ["0.005", 0.005], ["0,005", 0.005], ["12.75", 12.75],
    ["1.234", 1234], ["1.234,5", 1234.5], ["1,234.56", 1234.56], ["1.234.567", 1234567], ["1,234,567", 1234567],
    ["1,234", 1.234], [".5", 0.5], ["-0.5", -0.5], ["12.05.2026", null], ["1.23,4", null], ["1,5,5", null],
  ],
  "en-GB": [
    ["1234,5", 1234.5], ["0,5", 0.5], ["0,005", 0.005], ["1234.5", 1234.5], ["1,234", 1234], ["1.234", 1.234],
    ["1,234.5", 1234.5], ["1.234,5", 1234.5], ["1 234,5", 1234.5], ["1,234,567", 1234567], ["1.234.567", 1234567],
    ["12,75", 12.75], [",5", 0.5], ["1,23.5", null], ["12.05.2026", null], ["1.5.5", null], ["1,234,56", null],
  ],
  "de-CH": [
    ["1234.5", 1234.5], ["1234,5", 1234.5], ["0,5", 0.5], ["1’234.5", 1234.5], ["1'234,5", 1234.5],
    ["1’234’567", 1234567], ["1,234.5", 1234.5], ["1.234", 1.234], ["1,234", 1.234], ["1’23’4", null],
  ],
  "fr-FR": [
    ["1234,5", 1234.5], ["1234.5", 1234.5], ["1 234,5", 1234.5], ["1\u202f234\u202f567,8", 1234567.8], ["0.5", 0.5],
    ["1.234", 1.234], ["1.234,5", 1234.5], ["1,234.5", 1234.5], ["1 23,4", null],
  ],
  "en-IN": [
    ["12,34,567.5", 1234567.5], ["1,00,000", 100000], ["1,000", 1000], ["1234,5", 1234.5], ["0,5", 0.5],
    ["1,234,567", 1234567], ["12,5", 12.5], ["1.234", 1.234], ["1,0,00", null],
  ],
};

const show = (locale: string, props: Partial<NumberInputProps> = {}) => {
  const onValueChange = vi.fn();
  const formats = formatsFor(locale);
  render(
    <LanguageProvider formats={formats}>
      <NumberInput aria-label="v" onValueChange={onValueChange} {...props} />
    </LanguageProvider>,
  );
  const field = screen.getByRole("textbox") as HTMLInputElement;
  fireEvent.focus(field);
  return { field, onValueChange, formats };
};

const type = (field: HTMLInputElement, text: string) => {
  for (const char of text) fireEvent.change(field, { target: { value: field.value + char } });
};
const paste = (field: HTMLInputElement, text: string) => {
  fireEvent.paste(field);
  fireEvent.change(field, { target: { value: text } });
};

for (const [locale, cases] of Object.entries(TABLE)) {
  describe(locale, () => {
    for (const [text, value] of cases) {
      for (const [how, enter] of [["typed", type], ["pasted", paste]] as const) {
        it(`${how} ${JSON.stringify(text)} is ${value ?? "not read"}`, () => {
          const { field, onValueChange, formats } = show(locale);
          enter(field, text);
          fireEvent.blur(field);
          if (value === null) {
            expect(field.value).not.toBe("");
            expect(field.getAttribute("aria-invalid")).toBe("true");
            if (how === "pasted") expect(onValueChange).not.toHaveBeenCalled();
            else expect(onValueChange).toHaveBeenLastCalledWith(null);
            return;
          }
          expect(onValueChange).toHaveBeenLastCalledWith(value);
          expect(field.value).toBe(formats.number(value));
          expect(field.getAttribute("aria-invalid")).toBeNull();
        });
      }
    }
  });
}

describe("a sign the configuration does not take", () => {
  it("decimals={0}: a fraction stays in the field, marked", () => {
    for (const [locale, text] of [["de-DE", "12.7"], ["en-GB", "12,7"]] as const) {
      for (const enter of [type, paste]) {
        const { field, onValueChange } = show(locale, { decimals: 0 });
        enter(field, text);
        fireEvent.blur(field);
        expect(field.value).toBe(text);
        expect(field.getAttribute("aria-invalid")).toBe("true");
        expect(onValueChange).not.toHaveBeenCalledWith(127);
        cleanup();
      }
    }
  });

  it("min={0}: the minus stays, marked, and leaving clamps", () => {
    for (const enter of [type, paste]) {
      const { field, onValueChange } = show("en-GB", { min: 0 });
      enter(field, "-5");
      expect(field.value).toBe("-5");
      expect(field.getAttribute("aria-invalid")).toBe("true");
      expect(onValueChange).not.toHaveBeenCalledWith(5);
      fireEvent.blur(field);
      expect(field.value).toBe("0");
      expect(field.getAttribute("aria-invalid")).toBeNull();
      expect(onValueChange).toHaveBeenLastCalledWith(0);
      cleanup();
    }
  });
});

describe("a paste with the field's own unit", () => {
  it.each([
    ["en-GB", { suffix: "%" }, "50%", "50"],
    ["de-DE", { suffix: "€" }, "1.234,56 €", "1.234,56"],
    ["en-GB", { prefix: "€" }, "€ 1,234.56", "1,234.56"],
    ["en-GB", { suffix: "kg" }, "1,234.56 kg", "1,234.56"],
    ["en-GB", { prefix: "≥", suffix: "km/h" }, "≥120 km/h", "120"],
  ] as const)("%s %o reads %j", (locale, props, text, shown) => {
    const { field } = show(locale, props);
    paste(field, text);
    fireEvent.blur(field);
    expect(field.value).toBe(shown);
    expect(field.getAttribute("aria-invalid")).toBeNull();
  });

  it("another unit is not struck", () => {
    const { field, onValueChange } = show("en-GB", { suffix: "kg" });
    paste(field, "5 lb");
    fireEvent.blur(field);
    expect(field.value).toBe("5 lb");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("full-width digits of an input method are read", () => {
    const { field, onValueChange } = show("en-GB");
    fireEvent.compositionStart(field);
    fireEvent.input(field, { target: { value: "１２" }, isComposing: true });
    fireEvent.compositionEnd(field);
    expect(onValueChange).toHaveBeenLastCalledWith(12);
    expect(field.value).toBe("12");
  });
});

describe("leaving and counting", () => {
  it("a field corrected on leaving is not left red", () => {
    const { field } = show("de-DE", { decimals: 0, defaultValue: 1 });
    paste(field, "12,0");
    fireEvent.blur(field);
    expect(field.value).toBe("12");
    expect(field.getAttribute("aria-invalid")).toBeNull();
  });

  it("ArrowUp at the maximum reports once", () => {
    const { field, onValueChange } = show("en-GB", { max: 10, defaultValue: 8 });
    for (let i = 0; i < 5; i++) fireEvent.keyDown(field, { key: "ArrowUp" });
    expect(onValueChange.mock.calls).toEqual([[9], [10]]);
  });
});
