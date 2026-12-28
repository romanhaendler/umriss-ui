/* <AlarmList> – the alarm list as an interface,
   re-expressed in the interface of @umriss-ui/table.

   It is the one existing component with real requirements - lifecycle state,
   flood marking, freshness, selection - and therefore the honest test of
   whether the interface carries a real table. That is why it imports nothing
   from the package but its public entry.

   The list shows all four lifecycle states, and it shows all of them. The one
   an ordinary table loses is the third: came, resolved, and nobody saw it. It
   does not fall out, because the state is ONE field with four values and not a
   pair of booleans that invites `if (active)`.

   A flood is MARKED, never suppressed. All forty rows are there; the marking
   says that they came together. To decide that a human should not see an alarm
   is a safety decision and does not belong in a user-interface library.
   Snoozing is offered, not done: the list shows the action and reports what
   the operator asked for - which alarms, until when - and applies nothing. The
   application then calls `snooze()` on its own data, or refuses. The list
   reports, the application decides (ADR-0023 says the same of the schedule).

   The live region is polite, hidden and reports ONE number: the active
   unacknowledged ones, which also stands visible above the list. Not every arrival – a list that reads out forty arrivals during a flood
   gets switched off, and then it reports nothing at all any more.

   The table neither sorts nor pages here: the order - the worst first - the
   alarm model has already established, and no column is sortable.

   A hidden alarm - snoozed, suppressed, disabled -
   stays in the list too. It is drawn neutrally:
   no edge, its priority a word without its colour, its type muted, and its
   state stands there as a word. Colour is for what needs somebody now, and a
   hidden alarm is a decision already taken; that it exists is not. "Not
   absent, only deliberately hidden." */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent } from "react";
import { Badge, Button, Checkbox, ConfirmDialog, FormField, Input, Menu, MenuItem, Modal, ModalFooter, ModalHeader, Popover, RadioGroup, Tooltip, VisuallyHidden, formatDuration, useFreshness, useDensityFor, useFormats, useWording, warnOnce } from "@umriss-ui/core";
import type { Formats, FreshnessAges, FreshnessReading, Wording } from "@umriss-ui/core";
import { Pagination, useTable } from "@umriss-ui/table";
import type { TableSelection } from "@umriss-ui/table";
import { countAcknowledgeable, floodText, isActive, raisedText } from "./alarmModel";
import { PriorityMark, priorityWord } from "./PriorityMark";
import type { AlarmProjection, AlarmRow, LifecycleState } from "./alarmModel";
import styles from "./AlarmList.module.css";

/** The props of `AlarmList`: a div's attributes, the projection to show, and
    the hooks for selection, acknowledgement and freshness. */
export interface AlarmListProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** The projection from `alarmModel`. */
  view: AlarmProjection;
  /** Leaves out the visible heading "Alarms", where a card or widget around the
      list already says it. The grid keeps its name. */
  hideHeading?: boolean;
  /** The caller's selection helper; without it the list has no buttons -
      neither "Acknowledge" nor "Shelve" nor "Unshelve" -, and only the keys A
      and Shift+A still acknowledge. Deliberately the same one as for any other table: the
      rules on "everything filtered" versus "this page" are already decided
      there. */
  selection?: TableSelection<string>;
  /** The alarms are on their way, as the table's `loading` says: with none
      yet, placeholder rows stand and neither "no alarms" nor a count is
      claimed; rows already shown stay and dim.
      @default false */
  loading?: boolean;
  /** Gets the ids that are to be acknowledged. The component does not
      acknowledge itself – it does not own the alarms. Called by the bar's
      button and by the keys A (the focused alarm) and Shift+A (acknowledge
      all, after a question). Acknowledge all acts on the selection; without
      one it acts on the rows rendered inside the list's visible area - the
      rows whose box meets both its scroll area and the window, read when the
      question opens - never the filtered set as such. That is umriss's own
      rule, no standard's. The single keys act only while the focus is in the
      list's grid, never in a field, and cannot be remapped. */
  onAcknowledge?: (ids: readonly string[]) => void;
  /** Gets the ids the operator wants to snooze and the end they chose
      (`asOf` of the view plus a duration of `snoozeDurations`). The component
      snoozes nothing – the application calls `snooze()` on its own alarms, or
      refuses. The action stands beside "Acknowledge", on the selection, and
      needs `selection`, `snoozeDurations` and this handler. With
      `snoozeReason` there is a third argument: the reason, trimmed, or
      `undefined` when it is optional and left empty. Stored with `snooze()`,
      the reason is shown after the end and the name in the snoozed badge's
      tip and in what is spoken. */
  onSnooze?: (ids: readonly string[], until: number, reason?: string) => void;
  /** Asks for a reason when shelving: "Shelve" then opens a small panel with
      the durations and a field for the reason, and its button reports. With
      `"required"` the button waits for a reason, chosen or typed. Without this
      prop and `snoozeReasons`, "Shelve" is the menu of durations and reports
      at once. The list keeps no draft once the
      panel closes; Escape and a click outside close it without reporting. */
  snoozeReason?: "optional" | "required";
  /** The reasons the application offers when shelving, shown as choices above
      a free-text field for a reason not on the list. Opens the same panel as
      `snoozeReason`; choosing one clears the typed text and typing clears the
      choice, so exactly one reason is reported. */
  snoozeReasons?: readonly string[];
  /** The durations on offer, in milliseconds. Which are permitted is the
      application's rule; empty or missing, there is no snooze action.
      @default none - the application names them */
  snoozeDurations?: readonly number[];
  /** Gets the ids whose snooze the operator wants to end early. Shown, beside
      "Acknowledge", only with this handler and a selection. */
  onUnsnooze?: (ids: readonly string[]) => void;
  /** When the data was true. */
  asOf?: Date | number | null;
  /** From when the data counts as stale and from when as disconnected. Without
      them the list shows no freshness – a time without a rule for when it is
      too old is no information. */
  ages?: FreshnessAges;
  /** `"regular"` or `"compact"`; compact reduces the row height for very dense views.
      @default the density of the `UmrissProvider`, else `"compact"` */
  density?: "regular" | "compact";
  /** Height of the list's scroll area, e.g. `"480px"`: a list of hundreds of
      rows scrolls inside it, under its sticky header, instead of stretching the
      page. Only the rows in view are rendered then. Without it the list is as
      tall as its rows - or, in a pane of definite height, fills the pane and
      pages with as many whole rows as fit, not re-cut while focus is in the
      rows. */
  maxHeight?: string;
  /** The view of hidden alarms is on. The list does not filter - the
      projection does, with the table's own `preFilter` and `isHidden`; this
      only says what the switch shows. */
  hiddenOnly?: boolean;
  /** Offers the view as a switch beside its count. Without it the count
      stands as text. */
  onHiddenOnlyChange?: (hiddenOnly: boolean) => void;
  /** The old name of `ages`.
      @deprecated since 0.58 - use ages. */
  freshness?: FreshnessAges;
}

/** The panel behind "Snooze" when a reason is asked for. Its draft lives here
    and goes with it: the panel is mounted afresh for every opening. */
function SnoozePanel({
  durations,
  reasons,
  required,
  askReason,
  onConfirm,
}: {
  durations: readonly number[];
  reasons: readonly string[];
  required: boolean;
  /** False when only the durations are asked for (the key S without a reason rule). */
  askReason: boolean;
  onConfirm: (ms: number, reason: string) => void;
}) {
  const wording = useWording();
  const formats = useFormats();
  const [ms, setMs] = useState(String(durations[0]));
  const [reason, setReason] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const group = useRef<HTMLDivElement>(null);
  /* A popover does not take the focus in by itself. */
  useEffect(() => group.current?.querySelector<HTMLInputElement>("input:checked")?.focus(), []);
  const text = chosen ?? reason.trim();
  const blocked = required && text === "";
  return (
    <form
      className={styles.snoozeForm}
      onSubmit={(event) => {
        event.preventDefault();
        if (!blocked) onConfirm(Number(ms), text);
      }}
    >
      <FormField label={wording.alarmSnoozeDuration}>
        <RadioGroup
          ref={group}
          value={ms}
          onValueChange={setMs}
          options={durations.map((d) => ({ value: String(d), label: formatDuration(d, wording, { count: formats.count }) }))}
        />
      </FormField>
      {reasons.length > 0 && (
        <FormField label={wording.alarmSnoozeReason} required={required}>
          <RadioGroup
            value={chosen}
            onValueChange={(value) => {
              setChosen(value);
              setReason("");
            }}
            options={reasons.map((value) => ({ value, label: value }))}
          />
        </FormField>
      )}
      {askReason && <FormField label={reasons.length > 0 ? wording.alarmSnoozeOtherReason : wording.alarmSnoozeReason} required={required && reasons.length === 0}>
        <Input
          value={reason}
          onChange={(event) => {
            setReason(event.currentTarget.value);
            setChosen(null);
          }}
        />
      </FormField>}
      <Button type="submit" variant="primary" size="sm" disabled={blocked}>
        {wording.alarmSnooze}
      </Button>
    </form>
  );
}

function lifecycleWord(state: LifecycleState, wording: Wording): string {
  switch (state) {
    case "active-unacknowledged":
      return wording.alarmLifecycleActiveUnacknowledged;
    case "active-acknowledged":
      return wording.alarmLifecycleActiveAcknowledged;
    case "resolved-unacknowledged":
      return wording.alarmLifecycleResolvedUnacknowledged;
    default:
      return wording.alarmLifecycleResolvedAcknowledged;
  }
}

/** The availability as the badge's word and as the sentence spoken and shown
    in its tooltip - none while in service, which is the normal case and says
    nothing. A snooze's end is a time of day on the as-of day, a date and a time
    beyond it. */
function availabilityWords(row: AlarmRow, wording: Wording, formats: Formats): { short: string; full: string } | null {
  switch (row.availability) {
    case "snoozed": {
      const snooze = row.alarm.snooze;
      if (!snooze) return null;
      const until = new Date(snooze.until);
      const asOf = new Date(row.alarm.raised + row.age);
      const sameDay = formats.date(until) === formats.date(asOf);
      const end = sameDay ? formats.time(until, false) : formats.dateTime(until, false);
      /* While the alarm is still in alarm, the return time stands in the row,
         not only in the tip: it is the moment the alarm calls again. */
      const short = isActive(row.lifecycle) ? wording.alarmAvailabilitySnoozedUntil(end) : wording.alarmAvailabilitySnoozedShort;
      return { short, full: wording.alarmAvailabilitySnoozed(end, snooze.by, snooze.reason?.trim() || undefined) };
    }
    case "suppressed":
      return { short: wording.alarmAvailabilitySuppressed, full: wording.alarmAvailabilitySuppressed };
    case "disabled":
      return { short: wording.alarmAvailabilityDisabled, full: wording.alarmAvailabilityDisabled };
    default:
      return null;
  }
}

/** The alarm's name in one line: what the column cuts ends in an ellipsis and
    stands whole in a tip. */
function CutName({ text, className }: { text: string; className: string | undefined }) {
  const [cut, setCut] = useState(false);
  const span = useRef<HTMLSpanElement>(null);
  /* Measured before anybody points: a long press is armed by the content the
     tip had at the press. Again on the pointer, as a reader's text spacing
     changes no box. */
  const measure = useCallback(() => {
    const el = span.current!;
    const range = document.createRange();
    range.selectNodeContents(el);
    const width = range.getBoundingClientRect?.().width;
    if (width) el.style.setProperty("--_alarms-name", `${Math.ceil(width)}px`);
    setCut(el.scrollWidth > el.clientWidth);
  }, []);
  useLayoutEffect(() => {
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(measure);
    seen.observe(span.current!);
    return () => seen.disconnect();
  }, [text, measure]);
  return (
    <Tooltip content={cut ? text : null}>
      <span ref={span} className={className} onPointerEnter={measure}>
        {text}
      </span>
    </Tooltip>
  );
}

/** Alarm list: the lifecycle of an alarm, operable.

    The cadence lives in a wrapper of its own: without an as-of time and ages
    the list shows no freshness, and then no timer should run that re-renders
    the whole table every minute. */
const LIVE_INTERVAL_MS = 2000;

type BodyProps = Omit<AlarmListProps, "asOf" | "ages" | "freshness">;

/** The list of alarms, operable: a table over the rows of `alarmModel`, with
    priority, lifecycle state and age, the acknowledgement of one alarm or of
    the selection, and - with `asOf` and `ages` - how old the data is. It
    acknowledges nothing itself: it hands the ids to `onAcknowledge`. */
export function AlarmList(props: AlarmListProps) {
  const { asOf, ages: given, freshness, ...rest } = props;
  if (freshness !== undefined) warnOnce("@umriss-ui/alarms", "deprecated:AlarmList freshness", "AlarmList freshness is deprecated and goes in the next major release; use ages.");
  const ages = given ?? freshness;
  if (rest.selection === undefined && (rest.onSnooze !== undefined || rest.onUnsnooze !== undefined))
    warnOnce("@umriss-ui/alarms", "AlarmList without selection", "AlarmList needs a selection (useTableSelection) to offer onSnooze and onUnsnooze; without one the list has no buttons.");
  if (asOf === undefined || ages === undefined) {
    return <Body {...rest} freshness={null} />;
  }
  return <WithFreshness {...rest} asOf={asOf} ages={ages} />;
}

function WithFreshness({
  asOf,
  ages,
  ...rest
}: BodyProps & { asOf: Date | number | null; ages: FreshnessAges }) {
  const reading = useFreshness(asOf, ages);
  return <Body {...rest} freshness={reading} />;
}

function Body({
  view: projection,
  selection,
  onAcknowledge: acknowledgeAlarms,
  onSnooze: snoozeAlarms,
  snoozeDurations,
  snoozeReason,
  snoozeReasons,
  onUnsnooze: unsnoozeAlarms,
  density: ownDensity,
  maxHeight,
  className,
  freshness,
  hiddenOnly = false,
  onHiddenOnlyChange,
  hideHeading = false,
  loading = false,
  onKeyDown,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...rest
}: BodyProps & { freshness: FreshnessReading | null }) {
  const wording = useWording();
  const formats = useFormats();
  const showsAsOf = freshness !== null;
  const disconnected = freshness?.freshness === "lost";

  /* What the list reported last and how those alarms stood then: once they
     stand otherwise, the action has landed. */
  const [acted, setActed] = useState<{ ids: readonly string[]; was: string } | null>(null);
  const byId = useMemo(() => new Map(projection.filtered.map((row) => [row.id, row])), [projection.filtered]);
  const standing = (ids: readonly string[]) =>
    ids.map((id) => {
      const row = byId.get(id);
      return row === undefined ? "" : `${row.lifecycle} ${row.availability}`;
    }).join();
  /* Handed on as called: a host may count its arguments. */
  const noting = <A extends [readonly string[], ...unknown[]]>(report: ((...args: A) => void) | undefined) =>
    report &&
    ((...args: A) => {
      setActed({ ids: args[0], was: standing(args[0]) });
      report(...args);
    });
  const onAcknowledge = noting(acknowledgeAlarms);
  const onSnooze = noting(snoozeAlarms);
  const onUnsnooze = noting(unsnoozeAlarms);

  const [keyedId, setKeyedId] = useState<string | null>(null);
  /* A bounded scroll area windows its rows: a flood of thousands stays a
     screenful of nodes. Without a bound the list shows every row. */
  const { Table, Column, framed } = useTable(projection.visible, { rowKey: (row) => row.id, selection, virtual: maxHeight !== undefined });

  const alarms = useMemo(() => projection.filtered.map((row) => row.alarm), [projection.filtered]);

  /* The number BEFORE the action – and the same set the action then acts on.
     The selection may contain ids the current filter hides; if one counted over
     the filtered set and acknowledged over the whole selection, "acknowledge 2
     alarms" would stand on a button that acknowledges ten. Here the cut is made
     once and both are fed from it.

     Whether a confirmation comes of it the application decides – a confirmation
     the user cannot switch off is itself a danger during a flood. */
  const affected = useMemo(() => {
    if (selection === undefined) return [] as string[];
    return projection.filtered.map((row) => row.id).filter((id) => selection.selected.has(id));
  }, [projection.filtered, selection]);

  const first = projection.filtered[0];
  const viewAsOf = first === undefined ? 0 : first.alarm.raised + first.age;
  const acknowledgeable = useMemo(() => countAcknowledgeable(alarms, affected, viewAsOf), [alarms, affected, viewAsOf]);
  const allIds = useMemo(() => projection.filtered.map((row) => row.id), [projection.filtered]);
  const anyAcknowledgeable = useMemo(() => countAcknowledgeable(alarms, allIds, viewAsOf), [alarms, allIds, viewAsOf]);

  /* The selection if there is one; else the rows rendered inside the list's
     scroll area and the window - umriss's own rule, never the filtered set as
     such. Read from the DOM when the question opens. */
  const openAsk = () => {
    const selected = affected.length > 0;
    let ids = affected;
    if (!selected) {
      const area = tableBox.current?.querySelector("table")?.parentElement?.getBoundingClientRect();
      ids = Array.from(tableBox.current?.querySelectorAll<HTMLElement>("tr[data-alarm-id]") ?? [])
        .filter((tr) => {
          const box = tr.getBoundingClientRect();
          return area !== undefined && box.bottom > area.top && box.top < area.bottom && box.bottom > 0 && box.top < window.innerHeight;
        })
        .map((tr) => tr.dataset.alarmId!);
    }
    const count = countAcknowledgeable(alarms, ids, viewAsOf);
    if (count > 0) setAsk({ ids, count, selected });
    /* The button is enabled by the whole list, the question asks about the
       rows in view: with none there it says so instead of doing nothing. */
    else if (!selected && anyAcknowledgeable > 0) setNoneInView(anyAcknowledgeable);
  };

  /* The same cut feeds both actions. Only an alarm in service or already
     snoozed can be snoozed (`snooze()` leaves the others alone); only a
     snoozed one can be unsnoozed. The end is counted from the view's own
     as-of time, which every row carries as raised + age. */
  const chosen = useMemo(() => projection.filtered.filter((row) => selection?.selected.has(row.id)), [projection.filtered, selection]);
  const shelved = chosen.length > 0 || keyedId === null ? chosen : projection.filtered.filter((row) => row.id === keyedId);
  const snoozable = shelved.filter((row) => row.availability === "in-service" || row.availability === "snoozed");
  const snoozed = chosen.filter((row) => row.availability === "snoozed");

  /* Compact of its own accord; a provider that sets a density has a say. */
  const density = useDensityFor(ownDensity, "compact");

  const canShelve = onSnooze !== undefined && snoozeDurations !== undefined && snoozeDurations.length > 0;
  const asksReason = snoozeReason !== undefined || (snoozeReasons?.length ?? 0) > 0;
  const hiddenCount = wording.alarmHidden(projection.hiddenAlarms, formats.count(projection.hiddenAlarms));

  /* The panel's anchor, and a counter so that each opening starts empty. */
  const snoozeButton = useRef<HTMLButtonElement>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [openings, setOpenings] = useState(0);
  /* The alarm the key S was pressed on, when nothing is selected, and the cell
     the focus goes back to when the panel closes. */
  const returnTo = useRef<HTMLElement | null>(null);
  /* What "Acknowledge all" will report, fixed when its question opens: an alarm
     that arrives before the answer is not acknowledged. */
  const [ask, setAsk] = useState<{ ids: string[]; count: number; selected: boolean } | null>(null);
  const tableBox = useRef<HTMLDivElement>(null);
  const [noneInView, setNoneInView] = useState<number | null>(null);

  /* The one cell of the grid the Tab key reaches. */
  const gridCell = () => {
    const box = tableBox.current!;
    const cell = box.querySelector<HTMLElement>('td[tabindex="0"], th[tabindex="0"]');
    if (cell) return cell;
    box.tabIndex = -1;
    return box;
  };

  /* In a pane too low for them the head and three alarms keep their height,
     and what holds the list scrolls. Measured, as the pager takes one line or
     three; with `maxHeight` the height is the caller's. */
  const total = projection.filtered.length;
  useLayoutEffect(() => {
    const box = tableBox.current!;
    /* `offsetHeight` alone rounds a row down, and three times that is a row too few. */
    const tall = (el: HTMLElement) => Math.max(el.offsetHeight, parseFloat(getComputedStyle(el).height) || 0);
    const hold = () => {
      const scroll = box.querySelector("table")?.parentElement;
      const head = scroll?.querySelector("thead");
      const row = scroll?.querySelector<HTMLElement>("tbody tr[data-alarm-id]");
      const pager = box.querySelector<HTMLElement>("nav");
      box.style.minHeight =
        /* Only in a pane: on a list that flows, a height of its own would make
           the table take it for one, and page it. */
        framed && maxHeight === undefined && scroll && head && row
          ? `${Math.ceil(tall(head) + Math.min(3, total) * tall(row) + scroll.offsetHeight - scroll.clientHeight + (pager ? tall(pager) : 0))}px`
          : "";
    };
    hold();
    const pager = box.querySelector("nav");
    if (pager === null || typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(hold);
    seen.observe(pager);
    return () => seen.disconnect();
    /* The density sets the height of a row. */
  }, [framed, maxHeight, total, density]);

  /* A pressed button of the bar disables itself once the host has applied what
     it reported, and the focus would fall to the page. It goes on to the next
     enabled button of the bar, the one before it, or the grid. */
  const actions = useRef<HTMLDivElement>(null);
  const acknowledgeButton = useRef<HTMLButtonElement>(null);
  const pressed = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const button = pressed.current;
    if (button === null || !button.disabled) return;
    const { activeElement, body } = document;
    if (activeElement !== null && activeElement !== body && activeElement !== button) return;
    pressed.current = null;
    const buttons = Array.from(actions.current?.querySelectorAll("button") ?? []);
    const at = buttons.indexOf(button);
    const next = [...buttons.slice(at + 1), ...buttons.slice(0, at).reverse()].find((other) => !other.disabled);
    (next ?? gridCell()).focus();
  });

  /* The single keys act only while the focus is in the list's grid and not in
     a field (WCAG 2.1.4); a portal's panel or dialog is outside the table and
     so is not the grid. The focused alarm is the one whose row the cell is in. */
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    const id = target.closest<HTMLElement>("table tr[data-alarm-id]")?.dataset.alarmId;
    if (id === undefined || target.closest('input:not([type="checkbox"]), textarea, select, [contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    if (key === "a" && onAcknowledge !== undefined) {
      event.preventDefault();
      if (event.shiftKey) openAsk();
      else if (countAcknowledgeable(alarms, [id], viewAsOf) > 0) onAcknowledge([id]);
    } else if (key === "s" && !event.shiftKey && selection !== undefined && canShelve) {
      const row = projection.filtered.find((r) => r.id === id);
      const rows = chosen.length > 0 ? chosen : row === undefined ? [] : [row];
      if (!rows.some((r) => r.availability === "in-service" || r.availability === "snoozed")) return;
      event.preventDefault();
      returnTo.current = target.closest<HTMLElement>("td, th");
      setKeyedId(chosen.length > 0 ? null : id);
      setOpenings((n) => n + 1);
      setPanelOpen(true);
    }
  };
  const closePanel = () => {
    setPanelOpen(false);
    setKeyedId(null);
    returnTo.current?.focus();
  };
  /* The panel asks about alarms; when the last of them is gone, so is the
     question, and the focus it held goes to the grid. */
  if (panelOpen && snoozable.length === 0) {
    setPanelOpen(false);
    setKeyedId(null);
  }
  const panelWasOpen = useRef(false);
  useEffect(() => {
    const was = panelWasOpen.current;
    panelWasOpen.current = panelOpen;
    if (!was || panelOpen || snoozable.length > 0) return;
    const { activeElement, body } = document;
    if (activeElement === null || activeElement === body || activeElement.matches(":disabled") || activeElement.closest('[role="dialog"]')) {
      returnTo.current = gridCell();
      returnTo.current.focus();
    }
  });

  /* Under a filter the figure is that of the whole list, and says so. Without
     a connection nobody knows that there is none. */
  const filtering = projection.unfiltered.alarms > projection.filtered.length;
  const waiting = filtering ? projection.unfiltered.activeUnacknowledged : projection.activeUnacknowledged;
  /* Before the first answer a count of none would claim quiet. */
  const coming = loading && projection.unfiltered.alarms === 0;
  const figure = (count: number) =>
    (disconnected || coming) && count === 0 ? "" : filtering ? wording.alarmActiveBehindFilter(count, formats.count(count)) : wording.alarmActiveUnacknowledged(count, formats.count(count));

  /* The live region speaks one number. What comes from outside changes it at
     most once per two seconds of the view's as-of time; the host's next tick
     delivers the last change. There is no timer: a host that stops ticking also
     stops the speech, which is right for a list whose data has stopped. What
     the list's own action changed is spoken at once. */
  const [spoken, setSpoken] = useState({ at: viewAsOf, count: waiting });
  const landed = acted !== null && standing(acted.ids) !== acted.was;
  if (landed) setActed(null);
  /* With no row shown there is no time to read, so the change is spoken at once. */
  if (spoken.count !== waiting && (landed || first === undefined || Math.abs(viewAsOf - spoken.at) >= LIVE_INTERVAL_MS)) {
    setSpoken({ at: viewAsOf, count: waiting });
  }
  const ahead = figure(waiting) !== "" && figure(waiting) !== figure(spoken.count);

  return (
    <div className={[styles.list, className].filter(Boolean).join(" ")} {...rest} onKeyDown={handleKeyDown}>
      <div className={styles.bar}>
        {!hideHeading && <span className={styles.heading}>{wording.alarmList}</span>}
        {projection.flood !== null && <Badge tone="warning">{floodText(projection.flood, projection.rate, wording, formats.count)}</Badge>}
        {showsAsOf && freshness !== null && (
          <span className={styles.asOf} data-freshness={freshness.freshness}>
            {freshness.freshness === "lost"
              ? wording.freshnessDisconnected
              : freshness.freshness === "stale"
                ? wording.freshnessStale
                : wording.freshnessFresh}
            {freshness.age !== null && ` · ${formats.relative(freshness.age)}`}
          </span>
        )}
        {/* The switch stays while the view is on, even at zero - or the way
            back would vanish with the last hidden alarm. */}
        {onHiddenOnlyChange !== undefined && (projection.hiddenAlarms > 0 || hiddenOnly) ? (
          <Checkbox
            className={styles.hidden}
            checked={hiddenOnly}
            onCheckedChange={(checked) => onHiddenOnlyChange(checked)}
            label={<span className={styles.hiddenLabel}>{hiddenCount}</span>}
          />
        ) : (
          projection.hiddenAlarms > 0 && (
            <span className={styles.hidden}>{hiddenCount}</span>
          )
        )}
        {selection !== undefined && (onAcknowledge !== undefined || onUnsnooze !== undefined || (onSnooze !== undefined && canShelve)) && (
        <div
          ref={actions}
          className={styles.actions}
          /* The reader who leaves a button that still stands has moved on: data
             that disable it later move no focus. Leaving the window alone is no
             moving on: the button is still the page's focused element. */
          onBlur={({ target }) => {
            const button = (target as Element) as HTMLButtonElement;
            if (button === pressed.current && !button.disabled && document.activeElement !== button) pressed.current = null;
          }}
        >
        {selection !== undefined && onUnsnooze !== undefined && (
          <Button
            size="sm"
            disabled={snoozed.length === 0}
            onClick={(event) => {
              pressed.current = document.activeElement === event.currentTarget ? event.currentTarget : null;
              onUnsnooze(snoozed.map((row) => row.id));
            }}
          >
            {snoozed.length === 0 ? wording.alarmUnsnooze : wording.alarmUnsnoozeMany(snoozed.length, formats.count(snoozed.length))}
          </Button>
        )}
        {selection !== undefined && onSnooze !== undefined && snoozeDurations !== undefined && canShelve && (
          <>
            {asksReason ? (
              <Button
                ref={snoozeButton}
                size="sm"
                disabled={snoozable.length === 0}
                aria-haspopup="dialog"
                aria-expanded={panelOpen}
                onClick={() => {
                  if (panelOpen) return closePanel();
                  returnTo.current = snoozeButton.current;
                  setOpenings((n) => n + 1);
                  setPanelOpen(true);
                }}
              >
                {snoozable.length === 0 ? wording.alarmSnooze : wording.alarmSnoozeMany(snoozable.length, formats.count(snoozable.length))}
              </Button>
            ) : (
              <Menu
                align="end"
                trigger={
                  <Button ref={snoozeButton} size="sm" disabled={snoozable.length === 0}>
                    {snoozable.length === 0 ? wording.alarmSnooze : wording.alarmSnoozeMany(snoozable.length, formats.count(snoozable.length))}
                  </Button>
                }
              >
                {snoozeDurations.map((ms) => (
                  <MenuItem
                    key={ms}
                    onSelect={() => {
                      if (snoozable.length === 0) return;
                      pressed.current = snoozeButton.current;
                      onSnooze(snoozable.map((row) => row.id), viewAsOf + ms);
                    }}
                  >
                    {formatDuration(ms, wording, { count: formats.count })}
                  </MenuItem>
                ))}
              </Menu>
            )}
            {/* The key S opens this panel in both cases; without a rule for
                reasons it asks for the duration only. */}
            <Popover
              open={panelOpen}
              onOpenChange={(open) => (open ? setPanelOpen(true) : closePanel())}
              anchorRef={snoozeButton}
              focusRef={returnTo}
              align="end"
              closeOnTabOut
              role="dialog"
              aria-label={wording.alarmSnoozeMany(snoozable.length, formats.count(snoozable.length))}
              className={styles.snoozePanel}
            >
              <SnoozePanel
                key={openings}
                durations={snoozeDurations}
                reasons={snoozeReasons ?? []}
                required={snoozeReason === "required"}
                askReason={asksReason}
                onConfirm={(ms, reason) => {
                  const ids = snoozable.map((row) => row.id);
                  pressed.current = snoozeButton.current;
                  closePanel();
                  onSnooze(ids, viewAsOf + ms, reason === "" ? undefined : reason);
                }}
              />
            </Popover>
          </>
        )}
        {selection !== undefined && onAcknowledge !== undefined && (
          <Button
            ref={acknowledgeButton}
            variant="primary"
            size="sm"
            disabled={affected.length > 0 ? acknowledgeable === 0 : anyAcknowledgeable === 0}
            /* Only what was seen is acknowledged: the second click of a double
               click and a held Enter find other alarms than the first did. */
            onKeyDown={(event) => event.repeat && event.key === "Enter" && event.preventDefault()}
            onClick={(event) => {
              if (event.detail > 1) return;
              if (affected.length === 0) return openAsk();
              pressed.current = document.activeElement === event.currentTarget ? event.currentTarget : null;
              onAcknowledge(affected);
            }}
          >
            {/* Without a selection it does not say "acknowledge 0 alarms" but
                what the button does - and then asks about the rows in view. */}
            {acknowledgeable === 0 ? wording.alarmAcknowledge : wording.alarmAcknowledgeMany(acknowledgeable, formats.count(acknowledgeable))}
          </Button>
        )}
        </div>
        )}
      </div>

      {/* The figure on the screen is the rows' truth; what is spoken follows
          at its own pace: polite, and exactly one number. While both are the
          same it is one element, so that the words stand on the page once. */}
      {ahead && (
        <div aria-hidden="true" className={styles.live}>
          {figure(waiting)}
        </div>
      )}
      <div aria-live="polite" aria-atomic="true" className={coming ? styles.live : ahead || figure(spoken.count) === "" ? styles.spoken : styles.live}>
        {figure(spoken.count)}
      </div>

      <div ref={tableBox} className={styles.tableBox}>
      <Table
        grid
        aria-label={ariaLabelledBy === undefined ? (ariaLabel ?? wording.alarmList) : undefined}
        aria-labelledby={ariaLabelledBy}
        selectable={selection !== undefined}
        loading={loading}
        density={density}
        maxHeight={maxHeight}
        stickyHeader
        rowProps={(row) => ({
          className: styles.row,
          "data-alarm-id": row.id,
          "data-lifecycle": row.lifecycle,
          "data-priority": row.priority,
          "data-availability": row.availability,
        })}
        /* Empty on a live connection means quiet. Empty on a dead one means
           nothing at all – and that is something else. */
        empty={
          <span className={styles.empty}>
            {disconnected ? wording.alarmNoneDisconnected : hiddenOnly ? wording.alarmNoneHidden : filtering ? wording.alarmNoneFiltered : wording.alarmNone}
          </span>
        }
      >
        {/* First, so that the priority stays in view on a phone, where the table scrolls sideways. */}
        <Column value="priority" label={wording.alarmColumnPriority} sortable={false}>
          {(p, row) => (
            <span className={styles.priority}>
              <PriorityMark priority={p} lifecycle={row.lifecycle} availability={row.availability} />
              <span aria-hidden="true">{priorityWord(p, wording)}</span>
            </span>
          )}
        </Column>
        <Column id="type" label={wording.alarmColumnAlarm} value={(row) => row.type.label} rowHeader sortable={false}>
          {(label, row) => (
            <span className={styles.alarm}>
              <CutName text={label} className={styles.label} />
              {/* Words, not colour: the first of a trip, and the first of a flood. */}
              {row.firstOut && <Badge className={styles.counter}>{wording.alarmFirstOut}</Badge>}
              {projection.flood?.first === row.id && <Badge className={styles.counter}>{wording.alarmFirstInFlood}</Badge>}
              {/* A chattering type occupies one row of attention, not forty. */}
              {row.chatters && (
                <Badge tone="warning" pill className={styles.counter}>
                  {wording.alarmChatterHint(row.frequency, formats.count(row.frequency))}
                </Badge>
              )}
            </span>
          )}
        </Column>
        <Column value="lifecycle" label={wording.alarmColumnLifecycleState} sortable={false}>
          {/* The state stands there as a word. Colour alone carries nothing.
              A hidden alarm names its availability first, as a small neutral
              badge, and keeps its lifecycle beside it: snoozing changes
              neither the condition nor whether anybody acknowledged it. The
              badge says one word, so that the column holds one line; until
              when and by whom stand in its tooltip, and are spoken with it. */}
          {(state, row) => {
            const availability = availabilityWords(row, wording, formats);
            const badge =
              availability === null ? null : availability.short === availability.full ? (
                <Badge className={styles.availability}>{availability.short}</Badge>
              ) : (
                <Tooltip content={availability.full}>
                  <Badge className={styles.availability}>
                    <span aria-hidden="true">{availability.short}</span>
                    <VisuallyHidden>{availability.full}</VisuallyHidden>
                  </Badge>
                </Tooltip>
              );
            return (
              <span className={styles.state}>
                {badge}
                <span className={styles.lifecycle} title={lifecycleWord(state, wording)}>{lifecycleWord(state, wording)}</span>
              </span>
            );
          }}
        </Column>
        <Column
          id="raised"
          label={wording.alarmColumnRaised}
          value={(row) => new Date(row.alarm.raised)}
          format="dateTimeWithSeconds"
          numeric
          sortable={false}
        >
          {(_, row) => raisedText(row, formats)}
        </Column>
        <Column value="duration" label={wording.alarmColumnDuration} sortable={false}>
          {(ms) => <span className={styles.duration}>{formatDuration(ms, wording, { days: true, count: formats.count })}</span>}
        </Column>
        <Column value="frequency" label={wording.alarmColumnFrequency} format="count" sortable={false} />
        {/* In a pane of definite height the list pages with a fitted page; new
            alarms then do not roll it away under the operator. */}
        {framed && maxHeight === undefined && <Pagination />}
      </Table>
      </div>

      <ConfirmDialog
        open={ask !== null}
        onClose={() => setAsk(null)}
        onConfirm={() => {
          if (ask !== null) {
            pressed.current = acknowledgeButton.current;
            onAcknowledge?.(ask.ids);
          }
          setAsk(null);
        }}
        title={ask === null ? "" : ask.selected ? wording.alarmAcknowledgeSelected(ask.count, formats.count(ask.count)) : wording.alarmAcknowledgeInView(ask.count, formats.count(ask.count))}
        confirmLabel={wording.alarmAcknowledgeConfirm}
        cancelLabel={wording.alarmAcknowledgeCancel}
      />
      <Modal open={noneInView !== null} onClose={() => setNoneInView(null)} size="sm">
        <ModalHeader title={wording.alarmNoneInView} description={noneInView === null ? "" : wording.alarmNoneInViewHint(noneInView, formats.count(noneInView))} hideClose />
        <ModalFooter>
          <Button onClick={() => setNoneInView(null)}>{wording.close}</Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
