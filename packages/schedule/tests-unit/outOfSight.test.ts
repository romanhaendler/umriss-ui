// @vitest-environment jsdom
/* Which ancestors hide a bar from the reader: those that clip it, and an
   absolute element is not clipped by the static ones it is written in. */

import { expect, it } from "vitest";
import { outOfSight } from "../src/placeTooltip";

const WINDOW = { left: 0, top: 0, width: 1000, height: 800 };
/** A bar at 300 to 400, and a scroll box around it that ends at 200. */
function hidden(scroller: string, child: string): boolean {
  /* jsdom leaves an initial value empty. */
  const initial = "position: static; overflow: visible";
  document.body.innerHTML = `<div style="${initial}; ${scroller}"><div style="${initial}; ${child}"><div style="${initial}"></div></div></div>`;
  const [box, , plot] = [...document.querySelectorAll("div")];
  box!.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 200);
  return outOfSight({ left: 0, right: 50, top: 300, bottom: 400 }, plot!, WINDOW);
}

it("is hidden by what clips it, and by nothing an absolute element escapes", () => {
  expect(hidden("overflow: auto", "")).toBe(true);
  expect(hidden("overflow: auto", "position: sticky")).toBe(true);
  expect(hidden("overflow: auto; position: relative", "position: absolute")).toBe(true);
  expect(hidden("overflow: auto", "position: absolute")).toBe(false);
  expect(hidden("overflow: auto", "position: fixed")).toBe(false);
  expect(hidden("", "")).toBe(false);
});
