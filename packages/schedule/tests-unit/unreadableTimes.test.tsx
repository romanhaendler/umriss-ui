// @vitest-environment jsdom
/* What has a time that is no number is warned of and left out: writing its date
   would throw and take the tree down. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { useSchedule, type Intent, type Subtask } from "../src";

const at = (hour: number) => new Date(2026, 2, 17, hour).getTime();

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function Plan({ good = {}, onIntent }: { good?: Partial<Subtask>; onIntent?: (intent: Intent) => void }) {
  const { Schedule, Lane, Subtasks, Milestones } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
  return (
    <Schedule aria-label="Plan" {...(onIntent && { onIntent })}>
      <Lane id="a" label="Press" />
      <Lane id="b" label="Paint" />
      <Subtasks data={[{ id: "good", task: "o", lane: "a", from: at(8), to: at(9), ...good }, { id: "bad", task: "o", lane: "b", from: NaN, to: at(12) }]} tasks={[{ id: "o", color: "red" }]} />
      <Milestones data={[{ id: "never", lane: "a", at: NaN }]} />
    </Schedule>
  );
}

const plotOf = (host: HTMLElement) => host.querySelector<HTMLElement>("[role='application']")!;
const rest = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));

describe("a time that cannot be read", () => {
  /* First: each is said once. */
  it("is said in development, for a milestone and a lead too", async () => {
    render(<Plan good={{ leadIn: NaN }} />);
    await rest();
    const said = vi.mocked(console.warn).mock.calls.flat().join("\n");
    for (const name of ['subtask "bad"', 'milestone "never"', 'subtask "good" has leadIn']) expect(said).toContain(name);
  });

  it("is said for a time without end, and as what it is", async () => {
    render(<Plan good={{ id: "endless", to: Infinity }} />);
    await rest();
    const said = vi.mocked(console.warn).mock.calls.flat().join("\n");
    expect(said).toContain('subtask "endless" has from');
    expect(said).not.toContain("hairline");
  });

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

  it("starts no gesture and no intent", async () => {
    const onIntent = vi.fn();
    const { container } = render(<Plan onIntent={onIntent} />);
    fireEvent.pointerDown(plotOf(container), { clientX: 500, clientY: 66, pointerId: 1, button: 0 });
    fireEvent.pointerMove(plotOf(container), { clientX: 560, clientY: 66, pointerId: 1 });
    fireEvent.pointerUp(plotOf(container), { clientX: 560, clientY: 66, pointerId: 1 });
    fireEvent.keyDown(plotOf(container), { key: "+" });
    await rest();
    expect(onIntent).not.toHaveBeenCalled();
  });

  it.each<[string, Partial<Subtask>]>([["start", { from: NaN }], ["lead-in", { leadIn: NaN }]])("survives a %s that becomes one under the keys", async (_, good) => {
    const { container, rerender } = render(<Plan />);
    fireEvent.keyDown(plotOf(container), { key: "ArrowRight" });
    await rest();
    rerender(<Plan good={good} />);
    for (const key of ["+", "0", "-"]) fireEvent.keyDown(plotOf(container), { key });
    await rest();
    expect(plotOf(container)).toBeTruthy();
  });
});
