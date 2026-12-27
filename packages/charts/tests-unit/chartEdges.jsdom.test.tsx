// @vitest-environment jsdom

/* Small cases at the edges: a gradient of one value, readings closer than a second. */

import { describe, expect, it } from "vitest";
import { barEdges } from "../src/colourBar";

describe("a colour bar over one single value", () => {
  it("writes it once", () => {
    expect(barEdges(7, 3, 3, String)).toEqual([{ at: 0.5, text: "3" }]);
  });
});
