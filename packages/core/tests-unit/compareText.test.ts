import { describe, expect, it } from "vitest";
import { DEFAULT_FORMATS, formatsFor } from "../src";

describe("compareText", () => {
  it("orders the numbers inside a text by their value", () => {
    const names = ["item 10", "item 9", "item 100", "item 2"];
    for (const formats of [DEFAULT_FORMATS, formatsFor("de-DE")]) {
      expect([...names].sort(formats.compareText)).toEqual(["item 2", "item 9", "item 10", "item 100"]);
    }
  });

  it("keeps texts that differ by leading zeros apart, in either order of arrival", () => {
    expect(["1", "01", "001"].sort(DEFAULT_FORMATS.compareText)).toEqual(["001", "01", "1"].sort(DEFAULT_FORMATS.compareText));
    expect(DEFAULT_FORMATS.compareText("01", "1")).not.toBe(0);
    expect(DEFAULT_FORMATS.compareText("1", "1")).toBe(0);
  });

  it("agrees with the numeric collation wherever that one decides", () => {
    const numeric = new Intl.Collator("en-GB", { numeric: true });
    const pieces = ["a", "A", "ä", "b", "-", " ", ".", "0", "1", "2", "10", "007", ""];
    let seed = 7;
    const text = () => Array.from({ length: (seed = (seed * 48271) % 2147483647) % 6 }, () => pieces[(seed = (seed * 48271) % 2147483647) % pieces.length]).join("");
    for (let n = 0; n < 50000; n++) {
      const [a, b] = [text(), text()];
      const expected = Math.sign(numeric.compare(a, b));
      if (expected !== 0) expect([a, b, Math.sign(DEFAULT_FORMATS.compareText(a, b))]).toEqual([a, b, expected]);
    }
  });
});
