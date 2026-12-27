// @vitest-environment jsdom
/* What a plan says: findings, spans without a length, an empty and a loading
   plan, names on washed bars and the months' one form. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { LanguageProvider, useFormats } from "@umriss-ui/core";
import { useSchedule, type BlockedTime, type ScheduleProps, type Subtask } from "../src";
import { labelInk, washesAt } from "../src/sceneDraw";
import { partAt } from "../src/geometry";
import { monthText } from "../src/timeAxis";

const at = (hour: number, minute = 0, second = 0) => new Date(2026, 2, 17, hour, minute, second).getTime();
const work = (id: string, from: number, to: number): Subtask => ({ id, task: "o", lane: "press", from, to, name: id });

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function Plan({ data = [], blocked = [], ...rest }: { data?: Subtask[]; blocked?: BlockedTime[] } & Partial<ScheduleProps>) {
  const { Schedule, Lane, Subtasks, BlockedTimes } = useSchedule({ initialView: { domain: [at(6), at(14)] } });
  return (
    <Schedule aria-label="Plan" {...rest}>
      <Lane id="press" label="Press" />
      <Subtasks data={data} tasks={[{ id: "o", color: "red", name: "Order" }]} />
      <BlockedTimes data={blocked} />
    </Schedule>
  );
}

const plotOf = (host: HTMLElement) => host.querySelector<HTMLElement>("[role='application']")!;
const rest = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));
const summary = (host: HTMLElement) => document.getElementById(plotOf(host).getAttribute("aria-describedby")!)?.textContent ?? "";
/* Time 6:00 is x 0, an hour 100 pixels. */
const tooltipAt = async (host: HTMLElement, x: number) => {
  fireEvent.pointerMove(plotOf(host), { clientX: x, clientY: 22, pointerId: 1 });
  await rest();
  return [...(host.querySelector("[role='tooltip']")?.children ?? [])].map((line) => line.textContent);
};

describe("the summary", () => {
  it("counts subtasks in blocked time, not their pairs", () => {
    const blocked = [9, 10, 11].map((hour) => ({ id: `b${hour}`, lane: "press", from: at(hour), to: at(hour, 30) }));
    const { container } = render(<Plan data={[work("a", at(8), at(12))]} blocked={blocked} />);
    expect(summary(container)).toContain(" 1 subtask in blocked time.");
  });

  it("gives no counts while loading", () => {
    const { container } = render(<Plan loading />);
    expect(summary(container)).not.toMatch(/\d (lanes?|subtasks?)/);
  });

  it("promises no moves in the key help of a plan that takes none", () => {
    expect(summary(render(<Plan />).container)).not.toContain("Alt");
    expect(summary(render(<Plan intents={["move"]} />).container)).toContain("Alt with left or right");
  });
});

describe("an empty plan", () => {
  it("says so, in the caller's words where given, and not while loading", () => {
    const words = (host: HTMLElement) => host.querySelector("[data-schedule-empty]")?.textContent;
    expect(words(render(<Plan />).container)).toBe("No data");
    expect(words(render(<Plan empty="Nothing planned" />).container)).toBe("Nothing planned");
    expect(words(render(<Plan loading />).container)).toBeUndefined();
    expect(words(render(<Plan data={[work("a", at(8), at(9))]} />).container)).toBeUndefined();
    expect(words(render(<Plan blocked={[{ id: "b", lane: "press", from: at(8), to: at(9) }]} />).container)).toBeUndefined();
  });
});

describe("the tooltip", () => {
  it("writes the violated dependencies and blocked time before the overlaps, and counts what is too many", async () => {
    const data = [work("a", at(8), at(12)), ...["b", "c", "d", "e", "f"].map((id) => work(id, at(10), at(11)))];
    const { container } = render(<Plan data={data} blocked={[{ id: "x", lane: "press", from: at(8), to: at(9) }]} />);
    const lines = await tooltipAt(container, 250);
    expect(lines.slice(4)).toEqual(["In blocked time", "Overlap with b", "Overlap with c", "Overlap with d", "+ 2 more"]);
  });

  it("gives no length to a bar that ends before it starts, and is found by the pointer", async () => {
    const { container } = render(<Plan data={[work("back", at(12), at(9))]} />);
    expect(await tooltipAt(container, 601)).toEqual(["Order", "back", "17/03/2026 12:00–09:00"]);
  });

  it("does not call twenty seconds no time", async () => {
    const { container } = render(<Plan data={[work("blink", at(9), at(9, 0, 20))]} />);
    expect((await tooltipAt(container, 301))[3]).toBe("< 1 min");
  });
});

describe("partAt", () => {
  it("finds a bar with a negative width at its start", () => {
    const box = { subtask: work("a", 0, 0), miniature: false, depth: 0, y: 0, height: 10, outerFrom: 100, mainFrom: 100, mainTo: 40, outerTo: 40 };
    expect(partAt(box, 102, 5)).not.toBeNull();
  });
});

describe("labelInk", () => {
  const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
  const luminance = (colour: string) => {
    const [r, g, b] = colour.match(/\d+/g)!.map((v) => (+v / 255 <= 0.04045 ? +v / 255 / 12.92 : ((+v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
    return (x! + 0.05) / (y! + 0.05);
  };
  const schemes = {
    light: { alarm: rgb("#dc2626"), onAccent: rgb("#ffffff"), text: rgb("#1a1a1a") },
    dark: { alarm: rgb("#f87171"), onAccent: rgb("#072522"), text: rgb("#ededed") },
  };
  const inks = (colours: (typeof schemes)["light"]) => ({ dark: colours.onAccent, light: colours.text, white: "rgb(255, 255, 255)", black: "rgb(0, 0, 0)" });
  const washed = (fill: string, alarm: string, k: number) => {
    const t = 1 - 0.86 ** k;
    const [f, a] = [fill, alarm].map((c) => c.match(/\d+/g)!.map(Number));
    return `rgb(${f!.map((v, i) => Math.round(v + (a![i]! - v) * t)).join(", ")})`;
  };

  it("reads at 4.5 to 1 on a teal under three washes and on the hues of the dark scheme", () => {
    const cases: [keyof typeof schemes, string, number][] = [["light", rgb("#0f766e"), 2], ["light", rgb("#0f766e"), 3]];
    for (let hue = 0; hue < 360; hue += 5) cases.push(["dark", hsl(hue), 0]);
    for (const [scheme, fill, k] of cases) {
      const colours = schemes[scheme];
      const ink = inks(colours)[labelInk(fill, colours, k)];
      for (const ground of k === 0 ? [fill] : [washed(fill, colours.alarm, k)])
        expect(ratio(ground, ink), `${scheme} ${fill} ${k}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  function hsl(hue: number): string {
    const f = (n: number) => {
      const k = (n + hue / 30) % 12;
      return Math.round(255 * (0.55 - 0.75 * 0.45 * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    };
    return `rgb(${f(0)}, ${f(8)}, ${f(4)})`;
  }

  it("counts the washes that lie on one another", () => {
    const washes = [{ x0: 0, x1: 50 }, { x0: 20, x1: 80 }, { x0: 90, x1: 99 }];
    expect(washesAt(washes, 0, 100)).toBe(2);
    expect(washesAt(washes, 85, 100)).toBe(1);
    expect(washesAt(washes, 82, 88)).toBe(0);
  });
});

describe("monthText", () => {
  it("names a month in one form, with the year and without", () => {
    function Months() {
      const formats = useFormats();
      const named = (month: number, withYear: boolean) => monthText(formats, Date.UTC(2025, month, 1), 1, withYear);
      return <p>{JSON.stringify([2, 6, 8, 10].map((month) => [named(month, true), `${named(month, false)} 2025`]))}</p>;
    }
    const { container } = render(
      <LanguageProvider formats={{ locale: "de-DE", timeZone: "UTC" }}>
        <Months />
      </LanguageProvider>,
    );
    for (const [dated, alone] of JSON.parse(container.textContent!) as string[][]) expect(dated).toBe(alone);
  });
});
