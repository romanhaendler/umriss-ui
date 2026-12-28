// @vitest-environment jsdom
/* What a safety display must never do: keep an old figure, claim a zero nobody
   knows, acknowledge what was not seen, act on nothing, drop the focus. */

import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { useTableSelection } from "@umriss-ui/table";
import { DEFAULT_WORDING as W, DEFAULT_FORMATS } from "@umriss-ui/core";
import { AlarmBanner, AlarmList } from "../src";
import { acknowledge, alarmModel, isHidden, snooze } from "../src/alarmModel";
import type { Alarm, AlarmType } from "../src/alarmModel";

const NOW = new Date("2026-03-17T10:30:00Z").getTime();
const MIN = 60_000;
const TYPES: AlarmType[] = [{ id: "t", label: "Temperature high", priority: "critical" }];
const alarm = (id: string, extra: Partial<Alarm> = {}): Alarm => ({ id, type: "t", lifecycle: "active-unacknowledged", raised: NOW - 4 * MIN, ...extra }) as Alarm;
const viewOf = (alarms: readonly Alarm[], input = {}) => alarmModel({ alarms, types: TYPES, asOf: NOW }, input);
const AGES = { stale: MIN, lost: 5 * MIN };
const figure = (container: HTMLElement) => container.querySelector('[class*="_live_"]')?.textContent ?? "";
const spoken = (container: HTMLElement) => container.querySelector("[aria-live]")?.textContent ?? "";

function Live({ initial, onAck, focusable }: { initial: readonly Alarm[]; onAck?: (ids: readonly string[]) => void; focusable?: boolean }) {
  const [alarms, setAlarms] = useState(initial);
  const view = viewOf(alarms);
  const selection = useTableSelection(view.filtered.map((row) => row.id));
  return (
    <AlarmList
      view={view}
      selection={selection}
      snoozeDurations={[60 * MIN]}
      snoozeReason={focusable ? undefined : "optional"}
      onSnooze={(ids, until) => {
        setAlarms((a) => a.map((one) => (ids.includes(one.id) ? snooze(one, until, "op") : one)));
        selection.clear();
      }}
      onAcknowledge={(ids) => {
        onAck?.(ids);
        setAlarms((a) => acknowledge(a, ids, NOW).alarms);
        selection.clear();
      }}
    />
  );
}

describe("The figure over the list", () => {
  it("is the rows' truth at once, while the spoken one waits", () => {
    const two = [alarm("a"), alarm("b")];
    const { container, rerender } = render(<AlarmList view={viewOf(two)} />);
    rerender(<AlarmList view={viewOf(acknowledge(two, ["a", "b"], NOW).alarms)} />);
    expect(figure(container)).toBe(W.alarmActiveUnacknowledged(0));
    expect(spoken(container)).toBe(W.alarmActiveUnacknowledged(2));
    expect(container.querySelector('[class*="_live_"]')!.getAttribute("aria-hidden")).toBe("true");
  });

  it.each([
    ["connection lost", NOW - 10 * MIN],
    ["never connected", null],
  ])("claims no zero: %s", (_, asOf) => {
    const { container } = render(<AlarmList view={viewOf([])} asOf={asOf} ages={AGES} />);
    expect(container.textContent).not.toContain(W.alarmActiveUnacknowledged(0));
    expect(screen.getByText(W.alarmNoneDisconnected)).toBeTruthy();
  });

  it("says that a filter hides alarms, and how many are active", () => {
    const view = viewOf([alarm("a")], { preFilter: (row: { availability: never }) => isHidden(row.availability) });
    const { container } = render(<AlarmList view={view} hiddenOnly onHiddenOnlyChange={() => {}} />);
    expect(figure(container)).toBe(W.alarmActiveBehindFilter(1));
    expect(spoken(container)).toBe(W.alarmActiveBehindFilter(1));
    expect(screen.getByText(W.alarmNoneHidden)).toBeTruthy();
    expect(screen.queryByText(W.alarmNone)).toBeNull();
  });

  it("does not say there are no alarms when another filter empties the list", () => {
    render(<AlarmList view={viewOf([alarm("a")], { preFilter: () => false })} />);
    expect(screen.getByText(W.alarmNoneFiltered)).toBeTruthy();
  });
});

describe("Acknowledging what was seen", () => {
  it("ignores the second click of a double click in the banner", () => {
    const onAck = vi.fn();
    render(<AlarmBanner view={viewOf([alarm("a"), alarm("b")])} onAcknowledge={onAck} />);
    const button = screen.getByRole("button", { name: W.alarmAcknowledge });
    fireEvent.click(button, { detail: 1 });
    fireEvent.click(button, { detail: 2 });
    expect(onAck).toHaveBeenCalledTimes(1);
  });

  it("ignores a held Enter in the banner", () => {
    render(<AlarmBanner view={viewOf([alarm("a")])} onAcknowledge={() => {}} />);
    const button = screen.getByRole("button", { name: W.alarmAcknowledge });
    expect(fireEvent.keyDown(button, { key: "Enter", repeat: true })).toBe(false);
  });

  it("does not open the next question on the second click in the list", () => {
    const onAck = vi.fn();
    render(<Live initial={[alarm("a"), alarm("b")]} onAck={onAck} />);
    fireEvent.click(screen.getAllByRole("checkbox")[1]!);
    fireEvent.click(screen.getByRole("button", { name: W.alarmAcknowledgeMany(1) }), { detail: 1 });
    fireEvent.click(screen.getByRole("button", { name: W.alarmAcknowledge }), { detail: 2 });
    expect(onAck).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("Every press is answered", () => {
  it("says that nothing unacknowledged is in view, and how many are further along", () => {
    /* jsdom lays nothing out: every row's box is empty, so none is in view. */
    render(<Live initial={[alarm("a"), alarm("b")]} />);
    fireEvent.click(screen.getByRole("button", { name: W.alarmAcknowledge }));
    expect(screen.getByRole("dialog").textContent).toContain(W.alarmNoneInView);
    expect(screen.getByRole("dialog").textContent).toContain(W.alarmNoneInViewHint(2));
  });

  it("closes the shelve panel when its alarm goes away, and reports nothing", () => {
    const onSnooze = vi.fn();
    function Gone() {
      const [alarms, setAlarms] = useState<readonly Alarm[]>([alarm("a"), alarm("b")]);
      const view = viewOf(alarms);
      const selection = useTableSelection(view.filtered.map((row) => row.id));
      return (
        <>
          <button onClick={() => setAlarms((a) => a.slice(1))}>gone</button>
          <AlarmList view={view} selection={selection} snoozeDurations={[MIN]} snoozeReason="optional" onSnooze={onSnooze} />
        </>
      );
    }
    render(<Gone />);
    fireEvent.click(screen.getAllByRole("checkbox")[1]!);
    fireEvent.click(screen.getByRole("button", { name: W.alarmSnoozeMany(1) }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByText("gone"));
    expect(screen.queryByRole("dialog", { name: W.alarmSnoozeMany(1) })).toBeNull();
    expect(onSnooze).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(document.body);
  });
});

describe("The focus stays in the list", () => {
  it("goes to the next control of the bar when the pressed one disables itself", () => {
    render(<Live initial={[alarm("a"), alarm("b")]} />);
    fireEvent.click(screen.getAllByRole("checkbox")[1]!);
    const ack = screen.getByRole("button", { name: W.alarmAcknowledgeMany(1) });
    fireEvent.click(screen.getAllByRole("checkbox")[2]!);
    fireEvent.click(screen.getAllByRole("checkbox")[2]!);
    ack.focus();
    fireEvent.click(ack);
    /* "Acknowledge" stays enabled: the other alarm waits. */
    expect(document.activeElement).toBe(ack);
  });

  it("passes on to the enabled neighbour", () => {
    render(<Live initial={[alarm("a"), alarm("b")]} focusable />);
    fireEvent.click(screen.getAllByRole("checkbox")[1]!);
    const shelve = screen.getByRole("button", { name: W.alarmSnoozeMany(1) });
    shelve.focus();
    fireEvent.click(shelve);
    fireEvent.click(screen.getAllByRole("menuitem")[0]!);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: W.alarmAcknowledge }));
  });

  it("goes to the grid when no control of the bar is left", () => {
    render(<Live initial={[alarm("a")]} />);
    fireEvent.click(screen.getAllByRole("checkbox")[1]!);
    const ack = screen.getByRole("button", { name: W.alarmAcknowledgeMany(1) });
    ack.focus();
    fireEvent.click(ack);
    expect((ack as HTMLButtonElement).disabled).toBe(true);
    expect(document.activeElement).not.toBe(ack);
    expect(document.activeElement!.closest("table")).toBeTruthy();
  });

  it.each([
    [true, W.alarmBannerOpen],
    [false, ""],
  ])("stays in the banner after its last alarm (open list: %s)", (open, name) => {
    function Banner() {
      const [alarms, setAlarms] = useState<readonly Alarm[]>([alarm("a")]);
      return <AlarmBanner view={viewOf(alarms)} onOpen={open ? () => {} : undefined} onAcknowledge={(ids) => setAlarms((a) => acknowledge(a, ids, NOW).alarms)} />;
    }
    render(<Banner />);
    const button = screen.getByRole("button", { name: W.alarmAcknowledge });
    button.focus();
    fireEvent.click(button);
    expect(document.activeElement).toBe(open ? screen.getByRole("button", { name }) : screen.getByRole("region"));
  });
});

describe("Small texts", () => {
  it("shows the time alone on the as-of day, the date before it on another", () => {
    const view = viewOf([alarm("a"), alarm("b", { raised: NOW - 3 * 24 * 60 * MIN })]);
    const { container } = render(<AlarmList view={view} />);
    expect(container.textContent).not.toContain(DEFAULT_FORMATS.dateTime(new Date(NOW - 4 * MIN), true));
    expect(screen.getByText(DEFAULT_FORMATS.time(new Date(NOW - 4 * MIN), true))).toBeTruthy();
    expect(screen.getByText(DEFAULT_FORMATS.dateTime(new Date(NOW - 3 * 24 * 60 * MIN), true))).toBeTruthy();
    expect(screen.getByText(W.days(3))).toBeTruthy();
  });

  it("does not say twice that the banner has no connection", () => {
    const { container } = render(<AlarmBanner view={viewOf([])} asOf={NOW - 10 * MIN} ages={AGES} />);
    expect(container.textContent).toContain(W.alarmBannerDisconnected);
    expect(container.textContent!.split(W.freshnessDisconnected)).toHaveLength(2);
  });
});

/* The list's own action is no news from outside: its figure is spoken at once,
   with the view's clock standing still. */
describe("The spoken figure after the list's own action", () => {
  const two = [alarm("a"), alarm("b")];

  it("follows the button at once", () => {
    const { container } = render(<Live initial={two} />);
    fireEvent.click(screen.getAllByRole("checkbox")[0]!);
    fireEvent.click(screen.getByRole("button", { name: W.alarmAcknowledgeMany(2) }));
    expect(spoken(container)).toBe(W.alarmActiveUnacknowledged(0));
  });

  it("follows the single key at once", () => {
    const { container } = render(<Live initial={two} />);
    const cell = screen.getAllByRole("rowheader")[0]!;
    cell.focus();
    fireEvent.keyDown(cell, { key: "a" });
    expect(spoken(container)).toBe(W.alarmActiveUnacknowledged(1));
  });

  it("follows a host that applies the action later, and keeps its pace for the rest", () => {
    const view = (alarms: readonly Alarm[]) => <AlarmList view={viewOf(alarms)} onAcknowledge={() => {}} />;
    const { container, rerender } = render(view(two));
    const cell = screen.getAllByRole("rowheader")[0]!;
    cell.focus();
    fireEvent.keyDown(cell, { key: "a" });
    const id = cell.closest<HTMLElement>("tr")!.dataset.alarmId!;
    const done = acknowledge(two, [id], NOW).alarms;
    rerender(view(done));
    expect(spoken(container)).toBe(W.alarmActiveUnacknowledged(1));
    rerender(view([...done, alarm("c"), alarm("d")]));
    expect(spoken(container)).toBe(W.alarmActiveUnacknowledged(1));
  });
});
