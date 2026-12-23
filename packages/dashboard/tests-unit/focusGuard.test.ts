/* Every element the dashboard puts into the tab order shows the focus in a
   style of its own (ADR-0021) - read from the source, the same reading as
   core's guard (`scripts/styles/focus.ts`). */

import { describe, expect, it } from "vitest";
import { focusableElements, hasFocusStyle } from "../../../scripts/styles/focus.ts";

const SOURCES = import.meta.glob("../src/**/*.tsx", { query: "?raw", import: "default", eager: true }) as Record<
  string,
  string
>;
const STYLESHEETS = Object.values(
  import.meta.glob("../src/**/*.module.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>,
).join("\n");

describe("Focus styles of @umriss-ui/dashboard (ADR-0021)", () => {
  const elements = Object.entries(SOURCES).flatMap(([path, source]) =>
    focusableElements(path.replace("../src/", ""), source),
  );

  /* A tab stop set in an object that is spread onto its element is not seen by the reading: named here. */
  const SPREAD = ["body", "editingHead"];

  it("names every tab stop set by spreading, each with a ring of its own", () => {
    expect(Object.values(SOURCES).join("").match(/tabIndex: 0/g)).toHaveLength(SPREAD.length);
    for (const name of SPREAD) expect(STYLESHEETS).toMatch(new RegExp(`\\.${name}:focus-visible`));
  });

  it("writes no tab stop on an element itself", () => {
    expect(elements.map((element) => element.key)).toEqual([]);
  });

  it("give every element in the tab order a focus style of its own", () => {
    expect(elements.filter((element) => !hasFocusStyle(element.classes, STYLESHEETS)).map((e) => e.key)).toEqual([]);
  });
});
