// @vitest-environment jsdom
/* Every text that writes an instant says which year where the plan does not lie
   within one: the live region, the data table and its caption, the summary, the
   visible range and the milestone's tooltip. The plot is laid out as in
   readout.test.tsx (800 by 200 pixels). */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, within } from "@testing-library/react";
import { LanguageProvider } from "@umriss-ui/core";
import { GERMAN_FORMATS, GERMAN_WORDING } from "@umriss-ui/core/wording/de";
import { useSchedule } from "../src";
import type { Milestone, Subtask } from "../src";

/* A named zone, so that the year and the clock change are Berlin's wherever the test runs. */
const FORMATS = { timeZone: "Europe/Berlin" };
const at = (iso: string) => Date.parse(iso);

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 800, height: 200, right: 800, bottom: 200, toJSON: () => ({}),
  });
});
afterEach(() => vi.restoreAllMocks());

function Plan({ work, domain, milestones = [] }: { work: Subtask[]; domain: [number, number]; milestones?: Milestone[] }) {
  const { Schedule, Lane, Subtasks, Milestones, DataTable } = useSchedule({
    initialView: { domain },
  });
  return (
    <Schedule aria-label="Plan" intents={["move"]} zoomLimits={{ min: 3_600_000, max: 4 * 365 * 86_400_000 }}>
      <Lane id="a" label="Office" />
      <Subtasks data={work} tasks={[{ id: "o", color: "red", name: "Contract" }]} />
      <Milestones data={milestones} />
      <DataTable />
    </Schedule>
  );
}

const show = (ui: React.ReactElement, german = false) =>
  render(
    <LanguageProvider {...(german ? { wording: GERMAN_WORDING, formats: { ...GERMAN_FORMATS, ...FORMATS } } : { formats: FORMATS })}>{ui}</LanguageProvider>,
  );
const plotOf = (host: HTMLElement) => host.querySelector<HTMLElement>("[role='application']")!;
const readout = (host: HTMLElement) => host.querySelector("[aria-live='polite']")?.textContent ?? "";
const summary = (host: HTMLElement) => document.getElementById(plotOf(host).getAttribute("aria-describedby")!)!.textContent!;
const rest = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));
const key = async (host: HTMLElement, name: string) => {
  fireEvent.keyDown(plotOf(host), { key: name });
  await rest();
};
const table = (host: HTMLElement) => {
  fireEvent.click(within(host).getByRole("button", { name: /show data|daten anzeigen/i }));
  const found = within(host).getByRole("table");
  return {
    caption: found.querySelector("caption")!.textContent,
    cells: within(found).getAllByRole("row").slice(1).map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent)),
  };
};

const LEASE: Subtask[] = [{ id: "l", task: "o", lane: "a", name: "Lease", from: at("2024-07-01T00:00+02:00"), to: at("2026-07-01T00:00+02:00") }];
const YEARS: [number, number] = [at("2024-01-01T00:00+01:00"), at("2027-01-01T00:00+01:00")];

describe("a plan over several years", () => {
  it("names both dates of a long subtask in the live region", async () => {
    const { container } = show(<Plan work={LEASE} domain={YEARS} />);
    await key(container, "ArrowRight");
    expect(readout(container)).toBe("Office, Contract, Lease, 01/07/2024 00:00–01/07/2026 00:00");
  });

  it("says the years in the data table, its caption, the summary and the visible range", async () => {
    const { container } = show(<Plan work={LEASE} domain={YEARS} />);
    expect(summary(container)).toContain("from 01/01/2024 00:00 to 01/01/2027 00:00");
    await key(container, "+");
    expect(readout(container)).toMatch(/^From \d\d\/\d\d\/\d{4} \d\d:\d\d to \d\d\/\d\d\/\d{4} \d\d:\d\d\.$/);
    const { caption, cells } = table(container);
    expect(caption).toMatch(/from \d\d\/\d\d\/\d{4} /);
    expect(cells[0]!.slice(2, 5)).toEqual(["01/07/2024 00:00", "01/07/2026 00:00", "730 days"]);
  });

  it("says them in German", async () => {
    const { container } = show(<Plan work={LEASE} domain={YEARS} />, true);
    await key(container, "ArrowRight");
    expect(readout(container)).toBe("Office, Contract, Lease, 01.07.2024 00:00–01.07.2026 00:00");
    expect(table(container).cells[0]!.slice(2, 5)).toEqual(["01.07.2024 00:00", "01.07.2026 00:00", "730 Tage"]);
  });

  it("dates a day's work and a milestone with the year where the plan crosses a year's end", async () => {
    const work: Subtask[] = [{ id: "d", task: "o", lane: "a", name: "Move", from: at("2026-12-31T08:00+01:00"), to: at("2026-12-31T10:00+01:00") }];
    const milestones = [{ id: "m", lane: "a", at: at("2027-01-01T09:00+01:00"), label: "Handover" }];
    /* Only December in view: the plan alone calls for the year. */
    const { container } = show(<Plan work={work} milestones={milestones} domain={[at("2026-12-31T06:00+01:00"), at("2026-12-31T14:00+01:00")]} />);
    await key(container, "ArrowRight");
    expect(readout(container)).toBe("Office, Contract, Move, 31/12/2026 08:00–10:00");
    await key(container, "ArrowRight");
    expect(readout(container)).toBe("Office, Milestone: Handover, 01/01/2027 09:00");
  });
});

describe("a plan within one year", () => {
  const DAY_VIEW: [number, number] = [at("2026-03-28T06:00+01:00"), at("2026-03-28T14:00+01:00")];

  it("reads a subtask within one day without the year, and one over midnight with both dates", async () => {
    const work: Subtask[] = [
      { id: "d", task: "o", lane: "a", name: "Day", from: at("2026-03-28T08:00+01:00"), to: at("2026-03-28T10:00+01:00") },
      { id: "n", task: "o", lane: "a", name: "Night", from: at("2026-03-28T22:00+01:00"), to: at("2026-03-29T04:00+02:00") },
    ];
    const { container } = show(<Plan work={work} domain={DAY_VIEW} />);
    await key(container, "ArrowRight");
    expect(readout(container)).toBe("Office, Contract, Day, 28/03 08:00–10:00");
    await key(container, "ArrowRight");
    expect(readout(container)).toBe("Office, Contract, Night, 28/03 22:00–29/03 04:00");
  });

  it("gives a length from two weeks on in whole days, an hour lost to the clock change aside", () => {
    const work: Subtask[] = [
      /* 92 calendar days, one hour short of them. */
      { id: "q", task: "o", lane: "a", name: "Quarter", from: at("2026-03-01T00:00+01:00"), to: at("2026-06-01T00:00+02:00") },
      { id: "s", task: "o", lane: "a", name: "Short", from: at("2026-03-02T00:00+01:00"), to: at("2026-03-15T12:00+01:00") },
    ];
    const { container } = show(<Plan work={work} domain={[at("2026-03-01T00:00+01:00"), at("2026-06-01T00:00+02:00")]} />);
    expect(table(container).cells.map((cells) => cells[4])).toEqual(["92 days", "324 hrs"]);
  });

  it("gives two weeks that lose an hour to the clock change in days", () => {
    const work: Subtask[] = [{ id: "f", task: "o", lane: "a", name: "Fortnight", from: at("2026-03-23T00:00+01:00"), to: at("2026-04-06T00:00+02:00") }];
    const { container } = show(<Plan work={work} domain={[at("2026-03-23T00:00+01:00"), at("2026-04-06T00:00+02:00")]} />);
    expect(table(container).cells[0]![4]).toBe("14 days");
  });

  it("writes the year in a milestone's tooltip all the same", async () => {
    const milestones = [{ id: "m", lane: "a", at: at("2026-03-28T10:00+01:00"), label: "Handover" }];
    const { container } = show(<Plan work={[]} milestones={milestones} domain={DAY_VIEW} />);
    fireEvent.pointerMove(plotOf(container), { clientX: 400, clientY: 22, pointerId: 1 });
    await rest();
    expect(container.querySelector("[role='tooltip']")!.textContent).toBe("Milestone: Handover28/03/2026 10:00");
  });
});

describe("a view that ends at New Year's midnight", () => {
  it("lies within the year before it", () => {
    const work: Subtask[] = [{ id: "d", task: "o", lane: "a", name: "Move", from: at("2026-12-31T08:00+01:00"), to: at("2026-12-31T10:00+01:00") }];
    const { container } = show(<Plan work={work} domain={[at("2026-12-31T00:00+01:00"), at("2027-01-01T00:00+01:00")]} />);
    expect(summary(container)).toContain("from 31/12 00:00 to 01/01 00:00");
  });

  it("does not take the year from work that ends on it", () => {
    const work: Subtask[] = [{ id: "d", task: "o", lane: "a", name: "Move", from: at("2026-12-31T22:00+01:00"), to: at("2027-01-01T00:00+01:00") }];
    const { container } = show(<Plan work={work} domain={[at("2026-12-31T00:00+01:00"), at("2027-01-01T00:00+01:00")]} />);
    expect(summary(container)).toContain("from 31/12/2026 00:00 to 01/01/2027 00:00");
  });
});

describe("the ghost of a drag", () => {
  it("names both dates of work that ends on another day, and the day where the view holds more than one", () => {
    const work: Subtask[] = [
      { id: "n", task: "o", lane: "a", name: "Night", from: at("2026-03-17T22:00+01:00"), to: at("2026-03-18T04:00+01:00") },
    ];
    /* 800 px for 16 hours: an hour is 50 px. */
    const { container } = show(<Plan work={work} domain={[at("2026-03-17T16:00+01:00"), at("2026-03-18T08:00+01:00")]} />);
    const plot = plotOf(container);
    fireEvent.pointerDown(plot, { clientX: 450, clientY: 22, pointerId: 1, button: 0, buttons: 1 });
    fireEvent.pointerMove(plot, { clientX: 350, clientY: 22, pointerId: 1, buttons: 1 });
    expect(container.querySelector("[data-ghost]")!.textContent).toBe("17/03 20:00–18/03 02:00");
    fireEvent.pointerMove(plot, { clientX: 550, clientY: 22, pointerId: 1, buttons: 1 });
    expect(container.querySelector("[data-ghost]")!.textContent).toBe("18/03 00:00–06:00");
  });

  it("names the times alone where the view is one day", () => {
    const work: Subtask[] = [{ id: "n", task: "o", lane: "a", name: "Day", from: at("2026-03-17T10:00+01:00"), to: at("2026-03-17T12:00+01:00") }];
    /* 800 px for 16 hours: an hour is 50 px. */
    const { container } = show(<Plan work={work} domain={[at("2026-03-17T06:00+01:00"), at("2026-03-17T22:00+01:00")]} />);
    const plot = plotOf(container);
    fireEvent.pointerDown(plot, { clientX: 250, clientY: 22, pointerId: 1, button: 0, buttons: 1 });
    fireEvent.pointerMove(plot, { clientX: 350, clientY: 22, pointerId: 1, buttons: 1 });
    expect(container.querySelector("[data-ghost]")!.textContent).toBe("12:00–14:00");
  });
});

describe("what was spoken", () => {
  const DECEMBER: [number, number] = [at("2026-12-30T06:00+01:00"), at("2026-12-30T14:00+01:00")];
  const WORK: Subtask[] = [{ id: "d", task: "o", lane: "a", name: "Move", from: at("2026-12-30T08:00+01:00"), to: at("2026-12-30T10:00+01:00") }];

  /* The wheel zooms out past New Year; no key speaks. */
  const zoomOut = async (host: HTMLElement) => {
    fireEvent.wheel(plotOf(host), { deltaY: 4000, ctrlKey: true, clientX: 400, clientY: 22 });
    await rest();
    expect(summary(host)).toContain("2027");
  };
  const node = (host: HTMLElement) => {
    const walker = document.createTreeWalker(host.querySelector("[aria-live='polite']")!, NodeFilter.SHOW_TEXT);
    const texts: Node[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    return texts;
  };

  it.each([["ArrowRight"], ["0"]])("stays as it is over a zoom, after %s", async (name) => {
    const { container } = show(<Plan work={WORK} domain={DECEMBER} />);
    await key(container, name);
    const [texts, words] = [node(container), readout(container)];
    expect(words).toContain("30/12 ");
    await zoomOut(container);
    node(container).forEach((text, i) => expect(text).toBe(texts[i]));
    expect(readout(container)).toBe(words);
  });

  it("stays as it is when the page renders again with formats written inline", async () => {
    const page = () => <LanguageProvider formats={{ ...FORMATS }}><Plan work={WORK} domain={DECEMBER} /></LanguageProvider>;
    const { container, rerender } = render(page());
    await key(container, "ArrowRight");
    const words = readout(container);
    await zoomOut(container);
    rerender(page());
    expect(readout(container)).toBe(words);
  });
});

describe("the bands", () => {
  it("both write the date of the day a clock change shortens", () => {
    const from = at("2026-03-24T00:00+01:00");
    const { container } = show(<Plan work={[]} domain={[from, from + (800 / 45) * 86_400_000]} />);
    for (const name of ["day label", "time label"])
      expect([...container.querySelectorAll(`[data-schedule-overlay='${name}']`)].map((label) => label.textContent)).toContain("29/03");
  });
});

describe("the corner beside the day band", () => {
  const corner = (host: HTMLElement) => host.querySelector("[data-schedule-year]")?.textContent ?? null;
  /* 800 px: a day of 20 px or of 40 px is written short, one of 400 px with its year. */
  const DAY = 86_400_000;
  const bare = (from: string, days: number) => show(<Plan work={[]} domain={[at(from), at(from) + days * DAY]} />);

  it("names the year where the band's dates have none, and hides it from a screen reader", () => {
    const { container } = bare("2026-03-02T00:00+01:00", 20);
    expect(corner(container)).toBe("2026");
    expect(container.querySelector("[data-schedule-year]")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("names both years of a view that crosses New Year", () => {
    expect(corner(bare("2026-12-20T00:00+01:00", 20).container)).toBe("2026–2027");
  });

  it("names one year for a view that ends at New Year's midnight", () => {
    expect(corner(bare("2026-12-12T00:00+01:00", 20).container)).toBe("2026");
  });

  it("is empty where the dates carry their year, and where the months do", () => {
    expect(corner(bare("2026-03-02T00:00+01:00", 2).container)).toBeNull();
    expect(corner(bare("2026-01-01T00:00+01:00", 700).container)).toBeNull();
  });

  it("stands after a zone's name", () => {
    const from = at("2026-03-02T00:00-05:00");
    const { container } = render(
      <LanguageProvider formats={{ timeZone: "America/New_York" }}><Plan work={[]} domain={[from, from + 20 * DAY]} /></LanguageProvider>,
    );
    const zone = container.querySelector("[data-schedule-overlay='zone label']")!;
    expect(zone.nextElementSibling?.textContent).toBe("2026");
  });
});

describe("the present in the summary", () => {
  const view: [number, number] = [at("2026-03-28T06:00+01:00"), at("2026-03-28T14:00+01:00")];
  function Now({ now }: { now?: number }) {
    const { Schedule, Lane } = useSchedule({ initialView: { domain: view } });
    return (
      <Schedule aria-label="Plan" now={now}>
        <Lane id="a" label="Office" />
      </Schedule>
    );
  }

  it("says it where a now line is asked for, and not otherwise", () => {
    expect(summary(show(<Now now={at("2026-03-28T09:30+01:00")} />).container)).toContain(" Now: 28/03 09:30. ");
    expect(summary(show(<Now />).container)).not.toContain("Now:");
  });

  it("says it in German, also outside the view, with its year where that is another", () => {
    const { container } = show(<Now now={at("2027-01-02T09:30+01:00")} />, true);
    expect(summary(container)).toContain(" Jetzt: 02.01.2027 09:30. ");
  });

  it("is no live region", () => {
    const { container } = show(<Now now={at("2026-03-28T09:30+01:00")} />);
    expect(readout(container)).toBe("");
  });
});
