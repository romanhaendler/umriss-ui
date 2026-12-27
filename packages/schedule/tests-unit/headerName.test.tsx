// @vitest-environment jsdom
/* A lane's name made of elements: becoming cut or whole changes what is said
   about it and never the elements themselves. jsdom has no layout, so the test
   says how wide the names are. */

import { afterEach, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { Avatar } from "@umriss-ui/core";
import { useSchedule } from "../src";

let measure: ((entries: never[]) => void)[] = [];
let wide = 0;
vi.stubGlobal(
  "ResizeObserver",
  class {
    constructor(private readonly changed: (entries: never[]) => void) {}
    observe(): void {
      measure.push(this.changed);
    }
    unobserve(): void {}
    disconnect(): void {
      measure = measure.filter((one) => one !== this.changed);
    }
  },
);
afterEach(() => {
  vi.restoreAllMocks();
  measure = [];
});

const LABEL = (
  <>
    Press <input aria-label="Note" />
  </>
);

function Plan() {
  const { Schedule, Lane } = useSchedule({ initialView: { domain: [0, 8 * 3_600_000] } });
  return (
    <Schedule aria-label="Plan">
      <Lane id="press" label={LABEL} />
      <Lane id="weld" label="Weld" />
    </Schedule>
  );
}

const setWidth = async (width: number) => {
  wide = width;
  /* The observers' callbacks, then the mutation observer's. */
  await act(async () => [...measure].forEach((changed) => changed([])));
};

it("a name of elements keeps them, their text and the focus when it becomes cut and whole again", async () => {
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(() => wide);
  const { container } = render(<Plan />);
  const input = container.querySelector("input")!;
  input.focus();
  input.value = "typed";
  for (const width of [50, 0, 50]) {
    await setWidth(width);
    expect(container.querySelectorAll("[data-cut]")).toHaveLength(width === 0 ? 0 : 2);
    /* The column noticed: the cut names are one tab stop. */
    expect(container.querySelectorAll("[data-cut][tabindex='0']")).toHaveLength(width === 0 ? 0 : 1);
    expect(container.querySelector("input")).toBe(input);
    expect(input.value).toBe("typed");
    expect(document.activeElement).toBe(input);
  }
});

it("the tip of a cut name leaves out what is hidden from a screen reader", async () => {
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(() => wide);
  function Lanes() {
    const { Schedule, Lane } = useSchedule({ initialView: { domain: [0, 8 * 3_600_000] } });
    return (
      <Schedule aria-label="Plan">
        <Lane
          id="qi"
          label={
            <>
              <Avatar size="sm" name="Quality inspection" />
              Quality inspection
            </>
          }
        />
      </Schedule>
    );
  }
  const { container } = render(<Lanes />);
  await setWidth(50);
  fireEvent.pointerEnter(container.querySelector("[data-cut]")!, { pointerType: "mouse" });
  await act(async () => new Promise((done) => setTimeout(done, 700)));
  expect(document.querySelector("[role='tooltip']")!.textContent).toBe("Quality inspection");
});
