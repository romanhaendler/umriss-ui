// @vitest-environment jsdom
/* The alarm list as an interface. Pulled from
   @umriss-ui/core to @umriss-ui/table: what changed were the
   import paths and the names of the props on <AlarmList> -
   nothing else.

   The case that stands first is the reason for the whole component: the
   fleeting alarm – came, resolved, nobody saw it – must be visible. An ordinary
   table loses it. */

import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { AlarmList } from "../src";
import { alarmModel, alarmColumns, isHidden } from "../src/alarmModel";
import { GERMAN_FORMATS, GERMAN_WORDING } from "@umriss-ui/core/wording/de";
import type { Alarm, AlarmType } from "../src/alarmModel";
import { useTableSelection } from "@umriss-ui/table";
import { UmrissProvider, DEFAULT_WORDING, LanguageProvider, useWording } from "@umriss-ui/core";

const NOW = new Date("2026-03-17T10:30:00Z").getTime();
const MIN = 60_000;

const TYPES: AlarmType[] = [
  { id: "temp", label: "Furnace temperature too high", priority: "high" },
  { id: "pressure", label: "Pressure below target", priority: "medium" },
  { id: "filter", label: "Filter fouled", priority: "low" },
];

/** Three of the four lifecycle states, one per row. */
const ALARMS: Alarm[] = [
  { id: "m1", type: "temp", lifecycle: "active-unacknowledged", raised: NOW - 4 * MIN },
  {
    id: "m2",
    type: "pressure",
    lifecycle: "active-acknowledged",
    raised: NOW - 40 * MIN,
    acknowledgedAt: NOW - 30 * MIN,
  },
  {
    id: "m3",
    type: "filter",
    lifecycle: "resolved-unacknowledged",
    raised: NOW - 90 * MIN,
    resolved: NOW - 88 * MIN,
  },
];

function projectionOf(alarms: readonly Alarm[] = ALARMS) {
  return alarmModel({ alarms, types: TYPES, asOf: NOW });
}

function WithSelection({ onAcknowledge }: { onAcknowledge: (ids: readonly string[]) => void }) {
  const [alarms] = useState<readonly Alarm[]>(ALARMS);
  const projection = alarmModel({ alarms, types: TYPES, asOf: NOW });
  const selection = useTableSelection(projection.filtered.map((row) => row.id));
  return <AlarmList view={projection} selection={selection} onAcknowledge={onAcknowledge} />;
}

describe("The fleeting alarm stays visible", () => {
  it("shows the alarm that came and resolved again, unacknowledged", () => {
    render(<AlarmList view={projectionOf()} />);
    expect(screen.getByText("Filter fouled")).toBeTruthy();
    expect(screen.getByText(DEFAULT_WORDING.alarmLifecycleResolvedUnacknowledged)).toBeTruthy();
  });

  it("leaves the alarm that is done out – the model's only removal", () => {
    const done: Alarm[] = [
      ...ALARMS,
      {
        id: "m4",
        type: "pressure",
        lifecycle: "resolved-acknowledged",
        raised: NOW - 200 * MIN,
        resolved: NOW - 190 * MIN,
        acknowledgedAt: NOW - 189 * MIN,
      },
    ];
    render(<AlarmList view={projectionOf(done)} />);
    expect(screen.queryByText(DEFAULT_WORDING.alarmLifecycleResolvedAcknowledged)).toBeNull();
  });

  it("shows all three remaining states at once", () => {
    render(<AlarmList view={projectionOf()} />);
    expect(screen.getByText(DEFAULT_WORDING.alarmLifecycleActiveUnacknowledged)).toBeTruthy();
    expect(screen.getByText(DEFAULT_WORDING.alarmLifecycleActiveAcknowledged)).toBeTruthy();
    expect(screen.getByText(DEFAULT_WORDING.alarmLifecycleResolvedUnacknowledged)).toBeTruthy();
  });
});

describe("Priority stands there as a mark with a name", () => {
  it("shows the mark of each level, named", () => {
    render(<AlarmList view={projectionOf()} />);
    expect(screen.getAllByRole("img", { name: "Priority 2, high" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("img", { name: "Priority 3, medium" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("img", { name: "Priority 4, low" }).length).toBeGreaterThan(0);
  });
});

describe("Priority stands there as a word, not only as a colour", () => {
  it("names each of the three levels in the text", () => {
    render(<AlarmList view={projectionOf()} />);
    expect(screen.getByText(DEFAULT_WORDING.alarmPriorityHigh)).toBeTruthy();
    expect(screen.getByText(DEFAULT_WORDING.alarmPriorityMedium)).toBeTruthy();
    expect(screen.getByText(DEFAULT_WORDING.alarmPriorityLow)).toBeTruthy();
  });
});

describe("The live region", () => {
  it("is polite and reports the number of active unacknowledged ones", () => {
    const { container } = render(<AlarmList view={projectionOf()} />);
    const region = container.querySelector("[aria-live]");
    expect(region?.getAttribute("aria-live")).toBe("polite");
    expect(region?.textContent).toBe(DEFAULT_WORDING.alarmActiveUnacknowledged(1));
  });

  it("counts only active AND unacknowledged – not everything unacknowledged", () => {
    // The fleeting alarm is unacknowledged and still not active. If it
    // counted, the region would call somebody to a fault that is over.
    const { container } = render(<AlarmList view={projectionOf()} />);
    expect(container.querySelector("[aria-live]")?.textContent).toBe(
      DEFAULT_WORDING.alarmActiveUnacknowledged(1),
    );
  });

  it("follows the number when the set changes", () => {
    const two: Alarm[] = [
      ...ALARMS,
      { id: "m5", type: "pressure", lifecycle: "active-unacknowledged", raised: NOW - MIN },
    ];
    const { container, rerender } = render(<AlarmList view={projectionOf()} />);
    expect(container.querySelector("[aria-live]")?.textContent).toBe(
      DEFAULT_WORDING.alarmActiveUnacknowledged(1),
    );
    // The region changes at most once per two seconds of the view's time.
    rerender(<AlarmList view={alarmModel({ alarms: two, types: TYPES, asOf: NOW + 2000 })} />);
    expect(container.querySelector("[aria-live]")?.textContent).toBe(
      DEFAULT_WORDING.alarmActiveUnacknowledged(2),
    );
  });

  it("follows where the view's time runs backwards, as in a replay", () => {
    const { container, rerender } = render(<AlarmList view={projectionOf()} />);
    rerender(<AlarmList view={alarmModel({ alarms: ALARMS.filter((a) => a.lifecycle !== "active-unacknowledged"), types: TYPES, asOf: NOW - 60_000 })} />);
    expect(container.querySelector("[aria-live]")?.textContent).toBe(DEFAULT_WORDING.alarmActiveUnacknowledged(0));
  });

  it("says at once that nothing is left when no row is shown", () => {
    const { container, rerender } = render(<AlarmList view={projectionOf()} />);
    rerender(<AlarmList view={projectionOf([])} />);
    expect(container.querySelector("[aria-live]")?.textContent).toBe(DEFAULT_WORDING.alarmActiveUnacknowledged(0));
  });

  it("takes the root contract: rest props and a ref on the root, its aria-label on the grid", () => {
    let node: HTMLElement | null = null;
    const { container } = render(<AlarmList view={projectionOf()} aria-label="Plant 2" data-x="1" ref={(n) => void (node = n)} />);
    const root = container.querySelector("[data-x]");
    expect(root?.hasAttribute("aria-label")).toBe(false);
    expect(container.querySelector('[role="grid"]')?.getAttribute("aria-label")).toBe("Plant 2");
    expect(node).toBe(root);
  });
});

describe("Acknowledging", () => {
  it("reports exactly once per click – counted, not compared", () => {
    // Acknowledging the same selection twice yields the same set. A test that
    // compares sets cannot tell "once" from "twice".
    const onAcknowledge = vi.fn();
    render(<WithSelection onAcknowledge={onAcknowledge} />);
    const boxes = screen.getAllByRole("checkbox");
    fireEvent.click(boxes[1] as HTMLElement);
    const button = screen.getByRole("button", { name: /acknowledge/i });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onAcknowledge).toHaveBeenCalledTimes(2);
  });

  it("passes the ids of the selection through", () => {
    const onAcknowledge = vi.fn();
    render(<WithSelection onAcknowledge={onAcknowledge} />);
    const boxes = screen.getAllByRole("checkbox");
    fireEvent.click(boxes[1] as HTMLElement);
    fireEvent.click(boxes[2] as HTMLElement);
    fireEvent.click(screen.getByRole("button", { name: /acknowledge/i }));
    const ids = onAcknowledge.mock.calls[0]?.[0] as readonly string[];
    expect(ids).toHaveLength(2);
  });

  it("names the number before anything happens", () => {
    render(<WithSelection onAcknowledge={vi.fn()} />);
    const boxes = screen.getAllByRole("checkbox");
    fireEvent.click(boxes[1] as HTMLElement);
    expect(
      screen.getByRole("button", { name: DEFAULT_WORDING.alarmAcknowledgeMany(1) }),
    ).toBeTruthy();
  });

  it("acknowledges exactly what the button announces – even under a filter", () => {
    /* The selection may contain ids the filter hides. If the component counted
       over the filtered set and acknowledged over the whole selection,
       "acknowledge 1 alarm" would asOf on a button that acknowledges three –
       in a control room the worst kind of error: one that quietly does more
       than it announces. */
    const onAcknowledge = vi.fn();

    function WithFilter() {
      const [highOnly, setHighOnly] = useState(false);
      const projection = alarmModel(
        { alarms: ALARMS, types: TYPES, asOf: NOW },
        { preFilter: highOnly ? (row) => row.priority === "high" : undefined },
      );
      // The selection knows all three, independently of the filter.
      const selection = useTableSelection(ALARMS.map((m) => m.id));
      return (
        <>
          <button onClick={() => setHighOnly(true)}>filtern</button>
          <button onClick={() => ALARMS.forEach((m) => selection.toggle(m.id))}>alle</button>
          <AlarmList view={projection} selection={selection} onAcknowledge={onAcknowledge} />
        </>
      );
    }

    render(<WithFilter />);
    fireEvent.click(screen.getByRole("button", { name: "alle" }));
    // Three selected, two acknowledgeable: the third has long been acknowledged.
    expect(
      screen.getByRole("button", { name: DEFAULT_WORDING.alarmAcknowledgeMany(2) }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "filtern" }));
    const button = screen.getByRole("button", { name: DEFAULT_WORDING.alarmAcknowledgeMany(1) });
    fireEvent.click(button);

    // One was announced – so exactly one is acknowledged.
    expect(onAcknowledge).toHaveBeenCalledTimes(1);
    expect(onAcknowledge.mock.calls[0]?.[0]).toHaveLength(1);
  });

  it("acts on the rows in view without a selection, and is disabled when nothing can be acknowledged", () => {
    const { unmount } = render(<WithSelection onAcknowledge={vi.fn()} />);
    expect((screen.getByRole("button", { name: /acknowledge/i }) as HTMLButtonElement).disabled).toBe(false);
    unmount();
    const done = ALARMS.map((m) => ({ ...m, lifecycle: "active-acknowledged" as const }));
    function Quiet() {
      const view = projectionOf(done);
      const selection = useTableSelection(view.filtered.map((row) => row.id));
      return <AlarmList view={view} selection={selection} onAcknowledge={vi.fn()} />;
    }
    render(<Quiet />);
    expect((screen.getByRole("button", { name: /acknowledge/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("Empty is not the same as empty", () => {
  it("reports quiet when nothing is active", () => {
    render(<AlarmList view={projectionOf([])} />);
    expect(screen.getByText(DEFAULT_WORDING.alarmNone)).toBeTruthy();
  });

  it("says on a dead line that the emptiness means nothing", () => {
    // An empty list on a live connection means "all is quiet". On a
    // disconnected one it means nothing at all – and that is something else.
    render(
      <AlarmList
        view={projectionOf([])}
        asOf={null}
        ages={{ stale: 5 * MIN, lost: 30 * MIN }}
      />,
    );
    expect(screen.getByText(DEFAULT_WORDING.alarmNoneDisconnected)).toBeTruthy();
    expect(screen.queryByText(DEFAULT_WORDING.alarmNone)).toBeNull();
  });
});

describe("A flood is marked, not suppressed", () => {
  it("shows every row and the marking with it", () => {
    const flood: Alarm[] = Array.from({ length: 12 }, (_, i) => ({
      id: `f${i}`,
      type: "temp",
      lifecycle: "active-unacknowledged" as const,
      raised: NOW - i * 1000,
    }));
    render(
      <AlarmList
        view={alarmModel({
          alarms: flood,
          types: TYPES,
          asOf: NOW,
          flood: { windowMs: 10 * MIN, atLeast: 10 },
        })}
      />,
    );
    // Twelve rows, not fewer: nothing is hidden.
    expect(screen.getAllByText("Furnace temperature too high")).toHaveLength(12);
    expect(screen.getAllByText(DEFAULT_WORDING.alarmFloodHint(12, 10)).length).toBeGreaterThan(0);
  });
});

/* an override of the wording reaches the column names - in
   the list's header row and in the projection a caller builds a column menu and
   a CSV header row from. */
describe("Column names from the wording", () => {
  function Sample() {
    const wording = useWording();
    const projection = alarmModel({
      alarms: ALARMS,
      types: TYPES,
      asOf: NOW,
      columns: alarmColumns(wording),
    });
    return (
      <>
        <AlarmList view={projection} />
        <output data-testid="columns">{projection.columns.map((s) => s.label).join("|")}</output>
      </>
    );
  }

  it("reaches the header row and the projection", () => {
    render(
      <LanguageProvider wording={{ alarmColumnAlarm: "Alarm", alarmColumnAge: "Age" }}>
        <Sample />
      </LanguageProvider>,
    );
    expect(screen.getByRole("columnheader", { name: "Alarm" })).toBeTruthy();
    const columns = screen.getByTestId("columns").textContent!.split("|");
    expect(columns).toContain("Alarm");
    expect(columns).toContain("Age");
  });
});

/* The density, pulled here from `provider.test.tsx` in
   @umriss-ui/core when the alarm list left there. It is the
   case where it gets delicate: compact of its own accord – a provider that says
   nothing about the density must not pull it to "regular". */
describe("Density of the alarm list", () => {
  const tableClass = () => document.querySelector("table")?.className ?? "";

  it("stays at its own default without a statement, even under a provider", () => {
    render(
      <UmrissProvider>
        <AlarmList view={projectionOf()} />
      </UmrissProvider>,
    );
    expect(tableClass()).toMatch(/compact/);
  });

  it("becomes regular under regular", () => {
    render(
      <UmrissProvider density="regular">
        <AlarmList view={projectionOf()} />
      </UmrissProvider>,
    );
    expect(tableClass()).not.toMatch(/compact/);
  });

  it("lets a density on the list beat the setting", () => {
    render(
      <UmrissProvider density="regular">
        <AlarmList view={projectionOf()} density="compact" />
      </UmrissProvider>,
    );
    expect(tableClass()).toMatch(/compact/);
  });
});

/* hidden, never absent. A snoozed or
   out-of-service alarm stays in the list, drawn neutrally with its state as a
   word, and the list counts them. The German wording is asserted as the
   subject, not as a leftover. The pinned time zone is Europe/Berlin: the snooze
   ends 11:00 UTC, which is 12:00 there. */
describe("Hidden", () => {
  const HIDDEN: Alarm[] = [
    {
      id: "h1",
      type: "temp",
      lifecycle: "active-unacknowledged",
      raised: NOW - 6 * MIN,
      availability: "snoozed",
      snooze: { until: NOW + 30 * MIN, by: "M. Keller" },
    },
    { id: "h2", type: "pressure", lifecycle: "active-unacknowledged", raised: NOW - 8 * MIN, availability: "disabled" },
    {
      id: "h3",
      type: "filter",
      lifecycle: "resolved-unacknowledged",
      raised: NOW - 9 * MIN,
      resolved: NOW - 7 * MIN,
      availability: "suppressed",
    },
  ];
  const withHidden = () => alarmModel({ alarms: [...ALARMS, ...HIDDEN], types: TYPES, asOf: NOW });
  /** The row by its alarm's label and state: the list puts no id in the DOM. */
  const rowWith = (word: string) => screen.getByText(word).closest("tr");

  it("keeps each hidden alarm in the list with its state as a word", () => {
    render(<AlarmList view={withHidden()} />);
    expect(screen.getByText("Shelved until 12:00 by M. Keller")).toBeTruthy();
    expect(screen.getByText("Out of service")).toBeTruthy();
    expect(screen.getByText("Suppressed by design")).toBeTruthy();
    // The lifecycle still stands beside it: snoozing does not change it.
    expect(screen.getAllByText(DEFAULT_WORDING.alarmLifecycleActiveUnacknowledged)).toHaveLength(3);
  });

  it("draws a hidden row neutrally: its priority is a word without its colour", () => {
    render(<AlarmList view={withHidden()} />);
    const snoozed = rowWith("Shelved until 12:00 by M. Keller");
    const active = screen.getAllByText(DEFAULT_WORDING.alarmLifecycleActiveUnacknowledged)[0]!.closest("tr");
    expect(snoozed?.getAttribute("data-availability")).toBe("snoozed");
    expect(active?.getAttribute("data-availability")).toBe("in-service");
    const mark = (row: Element | null | undefined) => row?.querySelector('[role="img"][data-priority="high"]');
    expect(mark(snoozed)?.hasAttribute("data-neutral")).toBe(true);
    expect(mark(active)?.hasAttribute("data-neutral")).toBe(false);
  });

  it("counts them, and says nothing where there are none", () => {
    const { rerender } = render(<AlarmList view={withHidden()} />);
    expect(screen.getByText(DEFAULT_WORDING.alarmHidden(3))).toBeTruthy();
    rerender(<AlarmList view={projectionOf()} />);
    expect(screen.queryByText(DEFAULT_WORDING.alarmHidden(0))).toBeNull();
  });

  it("calls nobody to a hidden alarm", () => {
    const { container } = render(<AlarmList view={withHidden()} />);
    expect(container.querySelector("[aria-live]")?.textContent).toBe(DEFAULT_WORDING.alarmActiveUnacknowledged(1));
  });

  it("offers the view as a switch when the application takes it", () => {
    function View() {
      const [hiddenOnly, setHiddenOnly] = useState(false);
      const view = alarmModel(
        { alarms: [...ALARMS, ...HIDDEN], types: TYPES, asOf: NOW },
        hiddenOnly ? { preFilter: (row) => isHidden(row.availability) } : {},
      );
      return <AlarmList view={view} hiddenOnly={hiddenOnly} onHiddenOnlyChange={setHiddenOnly} />;
    }
    render(<View />);
    const toggle = screen.getByRole("checkbox", { name: DEFAULT_WORDING.alarmHidden(3) });
    expect((toggle as HTMLInputElement).checked).toBe(false);
    // The header row and six alarms.
    expect(screen.getAllByRole("row")).toHaveLength(7);
    fireEvent.click(toggle);
    expect((toggle as HTMLInputElement).checked).toBe(true);
    // The header row and the three hidden ones.
    expect(screen.getAllByRole("row")).toHaveLength(4);
    expect(screen.getByText("Out of service")).toBeTruthy();
  });

  it("keeps the switch while the view is on, even when nothing is hidden any more", () => {
    // Otherwise the way back would vanish with the last hidden alarm.
    render(<AlarmList view={projectionOf()} hiddenOnly onHiddenOnlyChange={() => {}} />);
    expect(screen.getByRole("checkbox", { name: DEFAULT_WORDING.alarmHidden(0) })).toBeTruthy();
  });

  it("speaks German from the German wording", () => {
    render(
      <LanguageProvider wording={GERMAN_WORDING} formats={GERMAN_FORMATS}>
        <AlarmList view={withHidden()} />
      </LanguageProvider>,
    );
    expect(screen.getByText("Zurückgestellt bis 12:00 von M. Keller")).toBeTruthy();
    expect(screen.getByText("Außer Betrieb")).toBeTruthy();
    expect(screen.getByText("Durch Auslegung unterdrückt")).toBeTruthy();
    expect(screen.getByText("Unterdrückt oder zurückgestellt: 3")).toBeTruthy();
  });

  /* the availability is a small badge before the
     lifecycle - the word alone, so the state column holds one line; until
     when and by whom stand in its tooltip and in what is spoken. */
  it("shows a snooze as a short badge, the rest in its tooltip and in what is spoken", async () => {
    vi.useFakeTimers();
    try {
      render(<AlarmList view={withHidden()} />);
      const word = screen.getByText("Shelved until 12:00");
      expect(word.getAttribute("aria-hidden")).toBe("true");
      const badge = word.closest("[class*='badge']")!;
      expect(badge.className).toMatch(/neutral/);
      // Spoken: the whole sentence, in the same badge.
      expect(badge.textContent).toContain("Shelved until 12:00 by M. Keller");
      fireEvent.pointerEnter(badge);
      await act(() => vi.advanceTimersByTimeAsync(400));
      expect(screen.getByRole("tooltip").textContent).toBe("Shelved until 12:00 by M. Keller");
    } finally {
      vi.useRealTimers();
    }
  });

  /* A snooze's reason is the sentence's last word:
     in the tip and in what is spoken; the badge stays one word. */
  describe("a snooze's reason", () => {
    const withReason = (reason?: string) => {
      const alarm: Alarm = {
        id: "h1",
        type: "temp",
        lifecycle: "active-unacknowledged",
        raised: NOW - 6 * MIN,
        availability: "snoozed",
        snooze: { until: NOW + 30 * MIN, by: "M. Keller", reason },
      };
      return alarmModel({ alarms: [alarm], types: TYPES, asOf: NOW });
    };

    it("ends the sentence in the tip and in what is spoken, the badge staying one word", async () => {
      vi.useFakeTimers();
      try {
        render(<AlarmList view={withReason("valve being replaced")} />);
        const word = screen.getByText("Shelved until 12:00");
        const badge = word.closest("[class*='badge']")!;
        expect(word.textContent).toBe("Shelved until 12:00");
        expect(badge.textContent).toContain("Shelved until 12:00 by M. Keller: valve being replaced");
        fireEvent.pointerEnter(badge);
        await act(() => vi.advanceTimersByTimeAsync(400));
        expect(screen.getByRole("tooltip").textContent).toBe("Shelved until 12:00 by M. Keller: valve being replaced");
      } finally {
        vi.useRealTimers();
      }
    });

    it("is trimmed, and a blank one leaves the sentence as it was", () => {
      const { unmount } = render(<AlarmList view={withReason("  valve  ")} />);
      expect(screen.getByText("Shelved until 12:00 by M. Keller: valve")).toBeTruthy();
      unmount();
      for (const reason of [undefined, "", "   "]) {
        const again = render(<AlarmList view={withReason(reason)} />);
        expect(screen.getByText("Shelved until 12:00 by M. Keller")).toBeTruthy();
        again.unmount();
      }
    });

    it("speaks German with the German sentence", () => {
      render(
        <LanguageProvider wording={GERMAN_WORDING} formats={GERMAN_FORMATS}>
          <AlarmList view={withReason("Ventil wird getauscht")} />
        </LanguageProvider>,
      );
      expect(screen.getByText("Zurückgestellt bis 12:00 von M. Keller: Ventil wird getauscht")).toBeTruthy();
    });

    it("works with a wording of two parameters, which has no place for the reason", () => {
      render(
        <LanguageProvider wording={{ alarmAvailabilitySnoozed: (until: string, by: string) => `until ${until}, ${by}` }}>
          <AlarmList view={withReason("valve")} />
        </LanguageProvider>,
      );
      expect(screen.getByText(/until .*, M\. Keller$/)).toBeTruthy();
    });
  });

  it("names the day of a snooze that ends on another day", () => {
    const snooze = { until: NOW + 26 * 60 * MIN, by: "M. Keller" };
    const alarm: Alarm = { id: "h1", type: "temp", lifecycle: "active-unacknowledged", raised: NOW - 6 * MIN, availability: "snoozed", snooze };
    const view = alarmModel({ alarms: [alarm], types: TYPES, asOf: NOW });
    render(<AlarmList view={view} />);
    // 18 March, 13:30 in Berlin - the day after the as-of time (11:30 there).
    expect(screen.getByText("Shelved until 18/03/2026, 13:30 by M. Keller")).toBeTruthy();
  });
});

describe("The grid's name", () => {
  it("is the caller's aria-label, and the wording's when there is none", () => {
    const named = render(<AlarmList view={projectionOf()} aria-label="Line 1" />);
    expect(named.getByRole("grid").getAttribute("aria-label")).toBe("Line 1");
    named.unmount();
    const plain = render(<AlarmList view={projectionOf()} />);
    expect(plain.getByRole("grid").getAttribute("aria-label")).toBe(DEFAULT_WORDING.alarmList);
  });
  it("is the caller's aria-labelledby when given", () => {
    const { getByRole } = render(<><h2 id="h">Line 2</h2><AlarmList view={projectionOf()} aria-labelledby="h" /></>);
    expect(getByRole("grid", { name: "Line 2" })).toBeTruthy();
  });
});

describe("the heading", () => {
  it("can be left out, and the grid keeps its name", () => {
    const view = alarmModel({ alarms: [], types: [], asOf: 0 });
    render(<AlarmList view={view} hideHeading />);
    expect(screen.queryByText(DEFAULT_WORDING.alarmList)).toBeNull();
    expect(screen.getByRole("grid", { name: DEFAULT_WORDING.alarmList })).toBeTruthy();
  });
});

describe("a flood with nothing in the last ten minutes", () => {
  it("names the flood's own count over the rule's window", () => {
    const now = Date.UTC(2026, 2, 17, 10, 30);
    const alarms = Array.from({ length: 3 }, (_, i) => ({
      id: `f${i}`,
      type: "t",
      lifecycle: "active-unacknowledged" as const,
      raised: now - (20 + i) * 60_000,
    }));
    render(<AlarmList view={alarmModel({ alarms, types: [{ id: "t", label: "Trip", priority: "high" }], asOf: now, flood: { windowMs: 30 * 60_000, atLeast: 3 } })} />);
    expect(screen.getByText(DEFAULT_WORDING.alarmFloodHint(3, 30))).toBeTruthy();
    expect(screen.queryByText(DEFAULT_WORDING.alarmFloodHint(0, 10))).toBeNull();
  });
});

describe("an alarm list that is loading", () => {
  it("claims neither quiet nor a count before the first answer", () => {
    const { container, rerender } = render(<AlarmList view={projectionOf([])} loading />);
    expect(screen.getByRole("grid").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByText(DEFAULT_WORDING.alarmNone)).toBeNull();
    expect(container.textContent).not.toContain("active unacknowledged");
    rerender(<AlarmList view={projectionOf([])} />);
    expect(screen.getByText(DEFAULT_WORDING.alarmNone)).not.toBeNull();
    expect(container.textContent).toContain("active unacknowledged");
  });

  it("keeps the rows that stand", () => {
    const { container, rerender } = render(<AlarmList view={projectionOf()} />);
    const rows = container.querySelectorAll("[data-alarm-id]").length;
    rerender(<AlarmList view={projectionOf()} loading />);
    expect(container.querySelectorAll("[data-alarm-id]")).toHaveLength(rows);
    expect(screen.getByRole("grid").getAttribute("aria-busy")).toBe("true");
    expect(container.textContent).toContain("active unacknowledged");
  });
});
