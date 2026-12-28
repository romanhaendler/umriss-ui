// @vitest-environment jsdom

/* the charts carry their own wording (ADR-0031) - English by
   default, German behind a subpath, entry by entry, and a string prop still
   wins over the register. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useChart } from "../src";
import { GERMAN_CHARTS_WORDING } from "../src/wording/de";
import type { ChartsWording } from "../src";
import { renderChart, sizePlot } from "./renderChart";

let unmount: (() => void) | null = null;
beforeEach(() => sizePlot());
afterEach(() => {
  unmount?.();
  unmount = null;
  vi.restoreAllMocks();
});

type Props = { wording?: Partial<ChartsWording>; empty?: string };

function Nothing(props: Props) {
  const { Chart, XAxis, YAxis, Line } = useChart<{ t: number; a: number }>([]);
  return (
    <Chart aria-label="Nothing" {...props}>
      <XAxis value="t" />
      <YAxis />
      <Line value="a" name="A" />
    </Chart>
  );
}

async function empty(props: Props): Promise<string | null> {
  const r = await renderChart(<Nothing {...props} />);
  unmount = r.unmount;
  return r.host.querySelector(".uc-empty")?.textContent ?? null;
}

describe("Chart wording", () => {
  it("speaks English without a wording", async () => {
    expect(await empty({})).toBe("No data");
  });

  it("speaks the German register from its subpath", async () => {
    expect(await empty({ wording: GERMAN_CHARTS_WORDING })).toBe("Keine Daten");
  });

  it("falls back to English entry by entry", async () => {
    expect(await empty({ wording: { roleDescription: "Diagramm" } })).toBe("No data");
  });

  it("lets the string prop win over the register", async () => {
    expect(await empty({ wording: GERMAN_CHARTS_WORDING, empty: "Nothing yet" })).toBe("Nothing yet");
  });
});

describe("Sentences a series without a name and an empty chart are spoken in", () => {
  function Unnamed(props: Props) {
    const { Chart, XAxis, YAxis, Line } = useChart<{ t: number; a: number | null }>([{ t: 1, a: null }]);
    return (
      <Chart aria-label="Nothing" {...props}>
        <XAxis value="t" />
        <YAxis />
        <Line value="a" />
        <Line value="a" name="B" />
      </Chart>
    );
  }

  it("names the series in the wording's language and ends the empty text before them", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const view = await renderChart(<Unnamed wording={GERMAN_CHARTS_WORDING} />);
    unmount = view.unmount;
    await vi.waitFor(() => expect(view.host.textContent).toContain("Keine Daten. 2 Serien: Serie 1, B."), { timeout: 3000 });
  });
});
