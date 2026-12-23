/* A time that is no number is warned of and not drawn. No key and no pointer
   comes to stand on it: writing its date would throw and take the tree down. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { useSchedule } from "../src";

const at = (hour: number) => new Date(2026, 2, 17, hour).getTime();

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function Plan() {
  const { Schedule, Lane, Subtasks, Milestones } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
  return (
    <Schedule aria-label="Plan">
      <Lane id="a" label="Press" />
      <Lane id="b" label="Paint" />
      <Subtasks data={[{ id: "good", task: "o", lane: "a", from: at(8), to: at(9) }, { id: "bad", task: "o", lane: "b", from: NaN, to: at(12) }]} tasks={[{ id: "o", color: "red" }]} />
      <Milestones data={[{ id: "never", lane: "a", at: NaN }]} />
    </Schedule>
  );
}

const plotOf = (host: HTMLElement) => host.querySelector<HTMLElement>("[role='application']")!;
const rest = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));

describe("a time that cannot be read", () => {
  it("is passed over by the keys", async () => {
    const { container } = render(<Plan />);
    for (const key of ["ArrowRight", "End", "ArrowDown"]) {
      fireEvent.keyDown(plotOf(container), { key });
      await rest();
    }
    expect(container.querySelector("[aria-live='polite']")!.textContent).toContain("good");
  });

  it("gets no tooltip from the pointer", async () => {
    const { container } = render(<Plan />);
    fireEvent.pointerMove(plotOf(container), { clientX: 500, clientY: 66, pointerId: 1 });
    await rest();
    expect(container.querySelector("[role='tooltip']")).toBeNull();
  });
});
