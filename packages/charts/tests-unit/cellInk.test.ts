// @vitest-environment jsdom
/* The ink on a matrix cell: the theme's text or ground where one reads, black
   or white only where neither does. */

import { describe, expect, it, vi } from "vitest";
import { inkOn } from "../src/draw";

// A canvas of one pixel that understands opaque #rrggbb.
let pixel = "#000000";
const context = {
  set fillStyle(v: string) {
    pixel = v;
  },
  fillRect() {},
  getImageData: () => ({ data: new Uint8ClampedArray([1, 3, 5].map((i) => parseInt(pixel.slice(i, i + 2), 16))) }),
};
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);

describe("the ink of a cell", () => {
  const theme = { colorInk: "#1e293b", colorBg: "#fdfcf7" };

  it("is the theme's text on a light cell and its ground on a dark one", () => {
    expect(inkOn("#e0f2fe", theme)).toBe("#1e293b");
    expect(inkOn("#172554", theme)).toBe("#fdfcf7");
  });

  it("is black or white where neither of the theme's reads", () => {
    expect(inkOn("#6b7280", { colorInk: "#71717a", colorBg: "#888888" })).toBe("#ffffff");
  });
});
