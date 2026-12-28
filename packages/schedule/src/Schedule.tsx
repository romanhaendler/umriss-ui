/* <Schedule> - subtasks on lanes over time (CONTEXT.md, "The schedule").

   Structure of the DOM:
     .root            grid; carries the accessible name and the text context
       .corner        above the lane headers
       .dayBand       the coarse band: local days          (holds still)
       .headers       one header per ROW, real text        (scrolls with the lanes only)
       .plot          catches the pointer, and is the one tab stop whose keys
                      walk the subtasks (ADR-0030)
         canvas       data: grid, dependencies, subtasks, findings, selection
         canvas       overlay: hover and the ghost
         .ghostLabel  the ghost's times and findings, while a drag is in flight
         .grip        lead-in and lead-out grips of the selected subtask
       .corner
       .tickBand      the fine band: adaptive time ticks   (holds still)

   `data-row` on a header is the one place the layout's private word reaches
   the DOM, so that an application styling beside the schedule can tell the
   three apart: `lane` is a resource's own row,
   `groupHead` the slim line of an open **Lane group**, `miniature` the one row
   a folded group becomes. The word ROW is `rows.ts`'s and says what the plot
   lays out; a **Lane** is still a resource (ADR-0025). A lane's header also
   carries `data-lane`, a group's `data-group`, and a lane a drag may not go to
   carries `data-refused` for as long as that drag runs.

   Canvas access happens only inside effects. The canvas is hidden from
   assistive technology; the root names the schedule and the headers are
   text. What the canvas shows is spoken instead: the plot is described by a
   summary and reads the **Active subtask** into a live region beside it. */

import {
  useEffect,
  useImperativeHandle,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  useSyncExternalStore,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { flushSync } from "react-dom";
import { DAY, HOUR, MINUTE, type CalendarInput } from "@umriss-ui/charts";
import { AngleGlyph, Skeleton, Tooltip, VisuallyHidden, useFormats, useTimeZoneLabel, useWording } from "@umriss-ui/core";
import { ScheduleContext } from "./context";
import { warnDeprecated } from "./dev";
import type { ScheduleScene, PlacingItem, ScheduleInteraction, ScheduleTooltipTarget } from "./scene";
import { DEFAULT_LANE_HEIGHT } from "./sceneView";
import { fitHeight, outOfSight, placeTooltip, scaleOf } from "./placeTooltip";
import { ScheduleReadout, ScheduleTooltipContent, useSpanText } from "./ScheduleTooltip";
import type { Intent, IntentKind, Subtask, DependencyAttachment, DependencyEnds, DependencyRoute } from "./model";
import { DATE_ROOM, dateIn, fontScaleOf, monthRoom, monthText, presentText, SHORT_DAY, tickLabelsShown, timeText, yearsText, type ZoomLimits } from "./timeAxis";
import type { SnapRaster } from "./snap";
import styles from "./Schedule.module.css";

/** The props of `Schedule`: the attributes of a `<div>` and what the schedule
    reads itself. `ref`, `className`, `style` and the rest reach the root; the
    name (`aria-label`, `aria-labelledby`) reaches the figure root and the plot,
    and a `aria-describedby` of yours is joined to the plot's summary. */
export type ScheduleProps = ScheduleOwnProps &
  (
    | {
        /** What the schedule shows, for a screen reader: "Plan of week 38". One of `aria-label` and `aria-labelledby` is required. */
        "aria-label": string;
        "aria-labelledby"?: string;
      }
    | {
        /** The id of the element that names the schedule, as an alternative to `aria-label`. */
        "aria-labelledby": string;
        "aria-label"?: string;
      }
  );

interface ScheduleOwnProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "aria-label"> {
  /** Receives the root element. */
  ref?: Ref<HTMLDivElement> | undefined;
  /** Height in CSS pixels, both bands included, fixed. Left out, the schedule
      fills its frame - a stretched grid cell, a card the grid stretches, a
      container of definite height - and never goes below 400 px, which is also
      its height in a frame without one. A different floor goes through
      `style`'s `minHeight` (ADR-0050). The width is the host's.
      @default fills the frame, at least 400 px */
  height?: number;
  /** Height of one lane in pixels at the default font size of 16 px; the
      schedule multiplies it by the root font size over 16 px when that ratio
      is above 1, so lane names keep their room in a reader's larger font.
      @default 44 */
  laneHeight?: number;
  /** Width of the lane headers in pixels - at most 28% of the schedule
      (never under 120 pixels), so that on a phone the plot keeps the larger part.
      @default 160 */
  headerWidth?: number;
  /** A working calendar: the intervals in which time counts. Nights and
      weekends outside them are cut out of the axis. Without intervals every
      hour counts, as on the wall clock. Its type, `CalendarInput`, and
      `workingCalendar`, which builds one, come from `@umriss-ui/charts`.
      @default [] */
  calendar?: CalendarInput;
  /** The narrowest and widest time span zoom may reach, in milliseconds.
      Widened, the bands go on from days to months, quarters and years.
      @default one hour to 28 days */
  zoomLimits?: ZoomLimits;
  /** The raster a drag lands on: `"ticks"` - the fine band's current step -, a
      step in milliseconds from local midnight, a step with an offset (shifts at
      06:00, 14:00 and 22:00 are eight hours offset by six), or `false` for none.
      It shapes the ghost and the intent, never the data. `"ticks"` follows the
      zoom: zoomed in, the raster is finer; a number or a step with an offset
      stays as given at every zoom.
      @default "ticks" */
  snap?: "ticks" | number | SnapRaster | false;
  /** The intents the caller handles. Each one enables its interaction; none
      leaves a read-only schedule (ADR-0023).
      @default [] */
  intents?: readonly IntentKind[];
  /** Whether a subtask may go to a lane. It narrows `"lane"`, it does not
      enable it.

      Asked once per lane when a drag takes hold, and asked again at the drop.
      The lanes it turns down are marked from the first frame of the drag - a
      planner sees the refusal before meeting it - and over one of them the
      ghost stays on the last lane that was allowed, the cursor says no and a
      line ties the ghost to the pointer. A refused lane costs the lane and
      nothing else: a drop after it still reports the move in time.

      It is asked for work dragged in from outside as well, with the key and
      task the application declared in `placing`.
      @default every lane is open */
  canMoveTo?: (subtask: Subtask, lane: string) => boolean;
  /** Called once per intent when a drag ends. The data changes only if the
      caller changes it. */
  onIntent?: (intent: Intent) => void;
  /** Click, context menu and hover, with what the pointer is on and where.
      While it is set, a right-click opens no browser menu. */
  onInteraction?: (interaction: ScheduleInteraction) => void;
  /** The selected task, controlled. Leave it out and the schedule keeps the
      selection itself. */
  selectedTask?: string | null;
  /** Called when a click selects a task or clears the selection, with the
      subtask that was clicked - null where the click was on a dependency or on
      nothing. A dependency belongs to the task of its predecessor, so a click
      on one that joins two tasks names that task. It is called again when
      another subtask of the same task is clicked. */
  onSelectedTaskChange?: (task: string | null, subtask: string | null) => void;
  /** What the application is dragging in from outside while it drags it - its
      key, task, the length of its main time, its lead-in and lead-out. The
      browser hands the dragged data over only on the drop, so the ghost before
      it can only come from here: set it on your own `dragstart`, clear it on
      `dragend`. Without `"place"` in `intents` no drop is accepted. */
  placing?: PlacingItem | null;
  /** How the dependencies are drawn: a `"curve"` that leaves and arrives
      forwards, a `"straight"` line, or `"orthogonal"` segments. A dependency may
      say otherwise for itself.
      @default "curve" */
  route?: DependencyRoute;
  /** Where a dependency's ends sit on their bars: the `"centre"` of both, or the
      `"nearest"` edge - which is the shortest line between two stops. Within
      one lane both mean the middle. A dependency may say otherwise for itself.

      It changes the picture and never a finding: whether a dependency is violated
      follows from its `leaves` and `arrives` alone.
      @default "centre" */
  attach?: DependencyAttachment;
  /** Whether a dependency's two ends are marked (`"dot"`: a dot where it
      leaves, an arrowhead where it arrives) or the line stands alone
      (`"none"`). The marks say where the line is anchored and which way it runs
      - a help while a plan is being read, and noise in a plan full of short moves.
      A dependency may say otherwise for itself.
      @default "dot" */
  endMarks?: DependencyEnds;
  /** What stands written in a bar: a function from a subtask to a line of
      text, or nothing for bars without text. The text is cut off with an
      ellipsis where the bar is too narrow for it and left out where even that
      would say nothing; a bar that began before the view keeps its text at the
      view's edge. */
  barLabel?: (subtask: Subtask) => string;
  /** The tooltip on a hovered subtask, milestone or dependency: its task, its times, its
      parts and its findings. `false` switches it off; a function receives
      what the pointer rests on and returns content of the application's own. */
  tooltip?: false | ((target: ScheduleTooltipTarget) => ReactNode);
  /** A line marking the present across the lanes: `true` follows the clock by
      the minute, an instant fixes it there.
      @default false */
  now?: boolean | number;
  /** The plan is on its way, as the chart's `loading` says (ADR-0042). A plan
      with work stays: it dims after a moment and takes no pointer - no new
      drag, no tooltip, no intent by key - until the answer is in; a drag
      begun before finishes and reports. The keys still walk it. While there
      is no work yet, a placeholder bar stands in each lane; with no lanes,
      placeholder lines stand in the lane column too. The plot is `aria-busy`
      meanwhile.
      @default false */
  loading?: boolean;
  /** `Lane`, `LaneGroup`, `Subtasks`, `Dependencies`, `BlockedTimes`,
      `Milestones` and `DataTable`, in the order they are to stand and be
      drawn. */
  children?: ReactNode;
  /** What stands in the middle of a plot without any subtask, milestone or
      blocked time; lanes stay. Not while `loading`.
      @default the wording's `scheduleEmpty` */
  empty?: ReactNode;
  /** The old name of `endMarks`.
      @deprecated since 0.58 - use `endMarks`. */
  ends?: DependencyEnds;
  /** The old name of `barLabel`.
      @deprecated since 0.58 - use `barLabel`. */
  label?: (subtask: Subtask) => string;
}

const NO_INTENTS: readonly IntentKind[] = [];
const DEFAULT_LIMITS = { min: HOUR, max: 28 * DAY };
const WALL_CLOCK: CalendarInput = [];
/** Where the placeholder bar of a waiting lane stands and how long it is, in % of the plot. */
const WAITING = [
  { left: 6, width: 24 },
  { left: 42, width: 34 },
  { left: 18, width: 20 },
  { left: 58, width: 28 },
] as const;
/** The room a character of a time label takes, at a root font size of 16 px. */
const LABEL_CHAR = 7;
/** The widths from which a day's date is written in its medium and long forms. */
const DATE_ROOM_MEDIUM = 84;
const DATE_ROOM_LONG = 200;

/** A plan of subtasks on lanes over time - people, vehicles, rooms - with
    dependencies between them. The contents are declared as children (`Lane`,
    `LaneGroup`, `Subtasks`, `Dependencies`, `BlockedTimes`, `Milestones`); the planner pans,
    zooms and drags, and every drag ends as an **Intent** through `onIntent`.
    The data changes only where the caller applies it; without `intents` the
    schedule is read-only. A ref gives the root `<div>`. */
export function Schedule(props: ScheduleProps & { scene: ScheduleScene }): ReactNode {
  const {
    ref,
    scene,
    "aria-label": nameLabel,
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy,
    height,
    laneHeight = DEFAULT_LANE_HEIGHT,
    headerWidth = 160,
    calendar = WALL_CLOCK,
    zoomLimits,
    snap = "ticks",
    intents = NO_INTENTS,
    onIntent,
    canMoveTo,
    onInteraction,
    selectedTask,
    onSelectedTaskChange,
    placing,
    route = "curve",
    attach = "centre",
    endMarks: endMarksProp,
    ends: endsOld,
    barLabel: barLabelProp,
    label: labelOld,
    tooltip,
    now,
    loading = false,
    empty,
    className,
    style,
    children,
    ...rest
  } = props;
  const name = { "aria-label": nameLabel, "aria-labelledby": labelledBy };
  if (endsOld !== undefined) warnDeprecated("Schedule ends", "endMarks");
  if (labelOld !== undefined) warnDeprecated("Schedule label", "barLabel");
  const ends = endMarksProp ?? endsOld ?? "dot";
  const label = barLabelProp ?? labelOld;

  /* One id per schedule, so that two on a page do not both claim
     `#…-group-presses` for their chevron's `aria-controls`. */
  const plotId = useId();
  const summaryId = `${plotId}-summary`;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const plotRef = useRef<HTMLDivElement | null>(null);
  const dataRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const formats = useFormats();
  const wording = useWording();
  const spanText = useSpanText();
  const timeZone = formats.timeZone;
  const zoneLabel = useTimeZoneLabel();

  const limitMin = zoomLimits?.min ?? DEFAULT_LIMITS.min;
  const limitMax = zoomLimits?.max ?? DEFAULT_LIMITS.max;
  /* A raster written inline is a new object on every render; its two numbers
     are what counts. */
  const snapStep = typeof snap === "object" ? snap.step : null;
  const snapOffset = typeof snap === "object" ? snap.offset : null;
  const snapKind = typeof snap === "object" ? null : snap;

  /* `now={true}` follows the clock: read at mount, then once a minute. A
     schedule that switches `now` on later shows the clock of its mount until
     the next minute - no second render just for that. */
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    if (now !== true) return;
    const timer = setInterval(() => setClock(Date.now()), MINUTE);
    return () => clearInterval(timer);
  }, [now]);
  const nowAt = now === true ? clock : typeof now === "number" ? now : null;

  /* A layout effect: the parts register in effects, which all run after it. */
  useLayoutEffect(() => {
    scene.attach();
  }, [scene]);

  useLayoutEffect(() => {
    const raster = snapKind ?? { step: snapStep ?? 0, offset: snapOffset ?? 0 };
    scene.setOptions({ laneHeight, calendar, zoomLimits: { min: limitMin, max: limitMax }, snap: raster, intents, now: nowAt, timeZone, weekStart: formats.weekStart, route, attach, ends });
  }, [scene, laneHeight, calendar, limitMin, limitMax, snapKind, snapStep, snapOffset, intents, nowAt, timeZone, formats.weekStart, route, attach, ends]);

  useEffect(() => {
    scene.setHandlers({ onIntent, canMoveTo, onInteraction, onSelectedTaskChange });
  }, [scene, onIntent, canMoveTo, onInteraction, onSelectedTaskChange]);

  useImperativeHandle(ref as Ref<HTMLDivElement | null>, () => rootRef.current as HTMLDivElement, []);

  /* No dependency list: after every commit, behind the effects of the parts
     that registered in it. */
  useEffect(() => {
    scene.settle();
    scene.data.warnOfMalformedData();
  });

  useEffect(() => {
    scene.setLoading(loading);
  }, [scene, loading]);

  useEffect(() => {
    scene.setControlledTask(selectedTask);
  }, [scene, selectedTask]);

  useEffect(() => {
    scene.setPlacing(placing ?? null);
  }, [scene, placing]);

  /* Above 0 while the sheets for paper stand; each drawing of them gets canvases
     of its own. */
  const [paper, setPaper] = useState(0);
  const sheetsRef = useRef<HTMLTableElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    const plot = plotRef.current;
    const data = dataRef.current;
    const overlay = overlayRef.current;
    if (!root || !plot || !data || !overlay) return;
    scene.bind(root, plot, data, overlay);
    const rect = plot.getBoundingClientRect();
    scene.resize(rect.width, rect.height);
    const observer = new ResizeObserver((entries) => {
      const box = entries[entries.length - 1]?.contentRect;
      if (box !== undefined) scene.resize(box.width, box.height);
    });
    observer.observe(plot);
    /* The page's print layout is not a resize the observer reports, and it
       prints light: inside the media query's change the layout can be measured
       and everything drawn anew, with the HTML in the DOM (`flushSync`). Paper
       takes the whole plan: a table with one row per lane, under a head and a
       foot the browser repeats on every sheet. The browser counts the sheets
       before that change, so the table is built at `beforeprint`, still at the
       screen's width; the rows' heights are the same on both. The way back
       restores the screen; observing anew has the observer report a size that
       had not settled yet. */
    const printMedia = typeof matchMedia === "function" ? matchMedia("print") : null;
    const sheetWidth = () => sheetsRef.current?.querySelector("[data-schedule-row]")?.clientWidth || plot.clientWidth || scene.getSnapshot().width;
    const toSheets = () => {
      let rows = false;
      flushSync(() => {
        rows = scene.beginPrint(sheetWidth());
        if (rows) setPaper((drawing) => drawing + 1);
      });
      if (!rows) return false;
      /* Now that the sheets stand, their own width can be measured. */
      flushSync(() => scene.beginPrint(sheetWidth()));
      const headers = scene.getSnapshot().headers;
      sheetsRef.current?.querySelectorAll<HTMLCanvasElement>("[data-schedule-row] > canvas").forEach((canvas, row) => scene.drawRow(canvas, headers[row]!));
      return true;
    };
    const toScreen = () => {
      flushSync(() => {
        setPaper(0);
        scene.endPrint();
      });
      flushSync(() => scene.redraw(plot.clientWidth, plot.clientHeight));
      observer.unobserve(plot);
      observer.observe(plot);
    };
    const onPrint = () => {
      if (!printMedia?.matches || !toSheets()) toScreen();
    };
    printMedia?.addEventListener?.("change", onPrint);
    window.addEventListener("beforeprint", toSheets);
    window.addEventListener("afterprint", toScreen);
    /* The reader's root font size: a probe of 1rem resizes exactly when it
       changes, which the document element's own box does not. */
    const probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:1rem;height:0";
    root.appendChild(probe);
    const readFont = () => scene.setFontScale(fontScaleOf(parseFloat(getComputedStyle(probe).width)));
    readFont();
    const fontWatch = new ResizeObserver(readFont);
    fontWatch.observe(probe);
    /* The wheel zooms, pans and scrolls the lanes, and the page must not scroll
       with it while it does: a listener that can prevent the default has to be
       registered as not passive, which React does not do. On the root and not
       the plot, so that the wheel over a lane's name scrolls the lanes too. */
    const onWheel = (event: WheelEvent) => scene.wheel(event);
    root.addEventListener("wheel", onWheel, { passive: false });
    /* Likewise the touch move: a grabbed bar must not scroll the page under
       the finger, and only a non-passive listener can say so. */
    const onTouchMove = (event: TouchEvent) => scene.touchMove(event);
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && scene.cancelEdit()) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("touchmove", onTouchMove);
      printMedia?.removeEventListener?.("change", onPrint);
      window.removeEventListener("beforeprint", toSheets);
      window.removeEventListener("afterprint", toScreen);
      observer.disconnect();
      fontWatch.disconnect();
      probe.remove();
      scene.unbind();
    };
  }, [scene]);

  const snapshot = useSyncExternalStore(scene.subscribe, scene.getSnapshot, scene.getServerSnapshot);

  /* A date is as wide as the reader's font makes it. */
  const { fontScale } = snapshot;
  const dateRoom = DATE_ROOM * fontScale;
  const dateRoomMedium = DATE_ROOM_MEDIUM * fontScale;
  const dateRoomLong = DATE_ROOM_LONG * fontScale;

  /* Where a day is too narrow for its date, one date speaks for a run of days,
     and the same run in both bands: two runs of different length named
     different days above and below the plot. */
  const { daysPerDate, dayWidth, months, monthRun } = snapshot;
  /* The first day in view that has time on the axis. */
  const firstDay = snapshot.days.findIndex((day) => day.width > 0 && day.x + day.width > 0);
  const roomPerMonth = monthRoom(monthRun) * fontScale;
  /* The first month label in view names its year, whichever month it is. */
  const monthShown = (month: { x: number; width: number }) => Math.min(month.x + month.width, snapshot.width) - Math.max(month.x, 0);
  const firstMonth = months.findIndex((month) => monthShown(month) >= roomPerMonth);

  /* While the plan's table lies over them, the headers and the plot are out of
     the picture, the tab order and the accessibility tree. */
  const covered = snapshot.dataTable?.open === true;
  const ghost = snapshot.ghost;
  /* The dates of the day band. A named day carries one, and so does the first
     day in view, whose run began before it. The label stands at the visible
     start of its day - a day that began before the view still says which day it
     is - and has the run's width as its room, up to the next date or the end of
     the view. */
  const dayCells = snapshot.days.map((day, index) => {
    /* The first day in view only where no earlier one speaks for its run: a
       named day that ends exactly at the view's edge still does. */
    const labelled = day.named || (index === firstDay && !snapshot.days.slice(0, index).some((earlier) => earlier.named));
    const next = snapshot.days.slice(index + 1).find((later) => later.named);
    const end = next?.x ?? (daysPerDate === 1 ? day.x + day.width : snapshot.width);
    const visible = Math.min(end, snapshot.width) - Math.max(day.x, 0);
    /* A run's dates all in the short form: a long one where a run happens to be
       wider read as a different kind of mark. A named day makes do with the
       room a clock change leaves it. */
    const room = daysPerDate === 1 ? visible : Math.min(visible, dateRoom);
    const holds = (needs: number) => room >= Math.floor(needs * (day.named ? SHORT_DAY : 1));
    return { day, end, labelled, holds };
  });
  /* One form for the whole row, the widest a whole day has room for, so that it
     holds while the plot pans: a day cut too short for it goes without a date.
     A shorter one only where no day in view can hold it. */
  const forms = [
    [dateRoomLong, formats.dateLong],
    [dateRoomMedium, formats.date],
    [dateRoom, formats.dateShort],
  ] as const;
  const [formRoom, form] =
    forms.find(([needs]) => daysPerDate === 1 && dayWidth >= Math.floor(needs * SHORT_DAY) && dayCells.some((cell) => cell.labelled && cell.holds(needs))) ?? forms[2];
  const timeLabel = (wallClock: number) => (snapshot.step >= DAY ? formats.dateShort(new Date(wallClock)) : timeText(formats, wallClock));
  const labelled = (marks: readonly { x: number; text: string }[]) =>
    tickLabelsShown(marks.map((mark) => ({ x: mark.x, width: mark.text.length * LABEL_CHAR * fontScale })), snapshot.width);
  const timeShown = labelled(snapshot.ticks.filter((tick) => tick.named).map((tick) => ({ x: tick.x, text: timeLabel(tick.wallClock) })));
  /* A month a calendar removes keeps its line and gives up its label. */
  const monthLabels = months.filter((month) => month.width >= roomPerMonth).map((month) => ({ x: month.x, text: monthText(formats, month.start, monthRun) }));
  const monthsShown = labelled(monthLabels);
  const spoken = snapshot.spoken;
  /* A plan that takes no intent has no keys that move anything. */
  const keyHelp = intents.length === 0 ? wording.scheduleKeyHelpReadOnly : wording.scheduleKeyHelp;
  const summary = snapshot.summary;
  /* The corner names the year where the band's dates have none. Judged on a
     whole day's width, not on the days as the view cuts them, so that it holds
     still while the plot pans. */
  const yearless =
    months.length > 0 ? firstMonth === -1 : snapshot.days.length > 0 && dayWidth < dateRoomMedium;
  const date = dateIn(formats, scene.data.extent, [summary.from, summary.to]);
  const instant = (at: number, written = date) => `${written(new Date(at))} ${timeText(formats, at)}`;
  /* What was spoken keeps the form of the moment it was spoken: a zoom that
     changes it would have the live region speak again, unasked. */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const spokenShort = useMemo(() => date === formats.dateShort, [spoken]);
  const spokenDate = spokenShort ? formats.dateShort : formats.date;
  /* What a group's chevron controls: every row that lies inside it - its heads
     and lanes while it is open, its one miniature row while it is folded, so
     the ids point at elements that exist either way. By the row's own key and
     not by its kind: a group's head and its folded miniature are the same row
     in two states, and a key that changed with the state would unmount the
     chevron on every fold and take the keyboard focus with it. Encoded,
     because `aria-controls` is a list split at spaces and a lane's id may hold
     one. */
  const rowId = (header: { key: string }) => `${plotId}-row-${encodeURIComponent(header.key)}`;
  const controlledBy = useMemo(() => {
    const byGroup = new Map<string, string[]>();
    for (const header of snapshot.headers) {
      for (const group of header.within) {
        if (header.kind === "groupHead" && group === header.group) continue;
        byGroup.set(group, [...(byGroup.get(group) ?? []), rowId(header)]);
      }
    }
    return byGroup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot.headers, plotId]);
  /* A group's name wins over its count: where a name would be cut, or pushed
     onto a second line in a folded group's row, the counts give way - all of
     them, so that the heads of one column read alike. Measured, since only the
     rendered name knows its width - anew whenever the column changes size or
     anything it renders changes (a row, a name, the count's wording), and once
     the fonts are in. Observed rather than keyed: a key misses what it
     forgets. Of the attributes only `data-cut` is observed, for the names' one
     tab stop; `hidden` is not, nor is it React's, so a render leaves it alone. */
  const headersRef = useRef<HTMLDivElement | null>(null);
  const lastName = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const column = headersRef.current;
    if (column === null) return;
    let live = true;
    const fit = () => {
      if (!live) return;
      const counts = [...column.querySelectorAll<HTMLElement>("[data-lane-count]")];
      for (const count of counts) count.hidden = false;
      const cut = counts.some((count) => {
        const name = count.previousElementSibling;
        if (!(name instanceof HTMLElement)) return false;
        const line = parseFloat(getComputedStyle(name).lineHeight);
        return name.scrollWidth > name.clientWidth || name.clientHeight > line * 1.5;
      });
      for (const count of counts) count.hidden = cut;
      rove(column, lastName.current);
    };
    fit();
    void document.fonts?.ready.then(fit);
    const resized = new ResizeObserver(fit);
    resized.observe(column);
    const changed = new MutationObserver(fit);
    changed.observe(column, { childList: true, characterData: true, subtree: true, attributeFilter: ["data-cut"] });
    return () => {
      live = false;
      resized.disconnect();
      changed.disconnect();
    };
  }, []);
  const refused = useMemo(() => new Set(ghost?.refusedLanes ?? []), [ghost?.refusedLanes]);

  /* The ghost's label stands above its bar, and under it in the topmost lane:
     the plot clips what leaves it, and a label a planner cannot read is worse
     than one on the other side. Measured like the tooltip, for the same
     reason. */
  const ghostRef = useRef<HTMLSpanElement | null>(null);
  const [ghostAt, setGhostAt] = useState({ x: 0, y: 0, at: "" });
  const ghostKey = ghost === null ? "" : `${ghost.x}:${ghost.y}:${ghost.from}:${ghost.to}:${ghost.overlap}:${ghost.violated}:${ghost.refused}:${ghost.blocked}`;
  useLayoutEffect(() => {
    const element = ghostRef.current;
    if (ghost === null || element === null) return;
    const gap = 4;
    const above = ghost.y - element.offsetHeight - gap;
    const below = ghost.y + ghost.height + gap;
    const next = {
      x: Math.max(2, Math.min(ghost.x, snapshot.width - element.offsetWidth - 2)),
      y: above >= 2 ? above : Math.min(below, snapshot.height - element.offsetHeight - 2),
      at: ghostKey,
    };
    setGhostAt((current) => (current.x === next.x && current.y === next.y && current.at === next.at ? current : next));
  }, [ghost, ghostKey, snapshot.width, snapshot.height]);

  /* The tooltip stands in the top layer, so that neither the plot nor anything
     around it cuts it, and is placed in the window from its measured size. It
     is written to the element before the frame is painted, after every render
     - its content may be the caller's own - and again when the page moves
     under it. The plot's pixels and its own are the window's only where nothing
     zooms or scales them. The keys' bar can be scrolled away, and the tooltip
     hides for as long; the pointer's lies under the pointer. */
  const tooltipRef = useRef<HTMLSpanElement | null>(null);
  const point = snapshot.tooltip;
  useLayoutEffect(() => {
    /* No element with `tooltip={false}`: a tap's hover goes all the same. */
    const element = tooltipRef.current;
    const plot = plotRef.current;
    if (point === null || !plot) return;
    const win = plot.ownerDocument.defaultView!;
    const place = () => {
      if (element === null) return;
      if (element.showPopover && !element.matches(":popover-open")) element.showPopover();
      const visual = win.visualViewport;
      const view = visual
        ? { left: visual.offsetLeft, top: visual.offsetTop, width: visual.width, height: visual.height }
        : { left: 0, top: 0, width: win.innerWidth, height: win.innerHeight };
      const own = scaleOf(element);
      fitHeight(element, view.height, own);
      const box = plot.getBoundingClientRect();
      const scale = scaleOf(plot, box.width);
      const { around } = point;
      const bar = { left: box.left + around.x0 * scale, right: box.left + around.x1 * scale, top: box.top + around.y0 * scale, bottom: box.top + around.y1 * scale };
      const at = placeTooltip(
        { x: box.left + point.x * scale, y: box.top + point.y * scale },
        bar,
        { width: element.offsetWidth * own, height: element.offsetHeight * own },
        view,
      );
      element.style.left = `${at.left / own}px`;
      element.style.top = `${at.top / own}px`;
      element.style.visibility = scene.gestures.byKeyboard && outOfSight(bar, plot, view) ? "hidden" : "";
    };
    place();
    /* A finger's tooltip goes with a scroll and with a tap outside the plot;
       a tap on the plot is the gestures'. */
    const tapped = scene.gestures.tapped;
    const outside = (event: Event) => {
      if (!plot.contains(event.target as Node)) scene.untap();
    };
    const scrolled = tapped ? scene.untap : place;
    win.addEventListener("scroll", scrolled, true);
    if (tapped) win.addEventListener("pointerdown", outside, true);
    win.addEventListener("resize", place);
    return () => {
      win.removeEventListener("scroll", scrolled, true);
      win.removeEventListener("pointerdown", outside, true);
      win.removeEventListener("resize", place);
    };
  });

  const corner = (
    <div className={styles.corner}>
      {zoneLabel !== null && (
        <span className={styles.zoneLabel} data-schedule-overlay="zone label">
          {zoneLabel}
        </span>
      )}
      {yearless && (
        <span className={styles.yearLabel} data-schedule-year="" data-schedule-overlay="year label" aria-hidden="true">
          {yearsText(formats, [summary.from, summary.to])}
        </span>
      )}
    </div>
  );
  /* How a place along the axis is written: in pixels, and on paper as a share of
     the row, which holds at whatever width the sheets are counted. */
  const px = (x: number) => `${x}px`;
  const share = (x: number) => `${(100 * x) / snapshot.width}%`;
  const dayBand = (across: (x: number) => string) => (
    <div className={styles.dayBand} aria-hidden="true" data-schedule-days="" data-schedule-clip="day band">
      {months.map((month, index) => (
        <span key={month.start} className={styles.day} data-line={month.x > 0 ? "" : undefined} style={{ left: across(month.x), width: across(month.width) }}>
          {/* A margin's share is of its own month or day. */}
          <span className={styles.dayLabel} data-schedule-overlay="day label" style={{ marginLeft: across === px ? px(Math.max(0, -month.x)) : `${(100 * Math.max(0, -month.x)) / month.width}%` }}>
            {monthShown(month) >= roomPerMonth ? monthText(formats, month.start, monthRun, index === firstMonth) : ""}
          </span>
        </span>
      ))}
      {dayCells.map(({ day, end, labelled, holds }) => {
        const hidden = Math.max(0, -day.x);
        const width = labelled ? end - day.x : day.width;
        return (
          <span key={day.start} className={styles.day} data-line={day.line && day.x > 0 ? "" : undefined} style={{ left: across(day.x), width: across(width) }}>
            <span className={styles.dayLabel} data-schedule-overlay="day label" style={{ marginLeft: across === px ? px(hidden) : `${width > 0 ? (100 * hidden) / width : 0}%` }}>
              {labelled && holds(formRoom) ? form(new Date(day.start)) : ""}
            </span>
          </span>
        );
      })}
    </div>
  );
  /* A tick label's own transform reckons in the band's width, where a `%` would
     be the label's: the sheets' band is a container, and its shares are `cqw`. */
  const inBand = (across: (x: number) => string, x: number) => (across === px ? px(x) : `${(100 * x) / snapshot.width}cqw`);
  const tickBand = (across: (x: number) => string) => (
    <div className={styles.tickBand} aria-hidden="true" data-schedule-ticks="" data-schedule-clip="time band" style={{ "--_schedule-band": inBand(across, snapshot.width) } as CSSProperties}>
      {snapshot.now !== null && <span className={styles.now} data-now="" data-schedule-overlay="now mark" style={{ left: across(snapshot.now) }} />}
      {months.map((month) => (
        <span key={month.start} className={styles.tick} data-line={month.x > 0 ? "" : undefined} style={{ left: across(month.x), "--_schedule-x": inBand(across, month.x) } as CSSProperties}>
          {month.width >= roomPerMonth && monthsShown.has(month.x) && (
            <span className={styles.tickLabel} data-schedule-overlay="time label">
              {monthText(formats, month.start, monthRun)}
            </span>
          )}
        </span>
      ))}
      {snapshot.ticks.map((tick) => (
        <span key={tick.wallClock} className={styles.tick} data-line={tick.line && tick.x > 0 ? "" : undefined} style={{ left: across(tick.x), "--_schedule-x": inBand(across, tick.x) } as CSSProperties}>
          {/* A label is left out inside another date's run, too close to the
              next time, and at an edge where pushed inwards it would still
              run into its neighbour. Its line is a question of its own
              (`gridLines`). */}
          {tick.named && timeShown.has(tick.x) && (
            <span className={styles.tickLabel} data-schedule-overlay="time label">
              {timeLabel(tick.wallClock)}
            </span>
          )}
        </span>
      ))}
    </div>
  );
  /* `above` is where the label's own box begins, in the plot. */
  const barSpan = (bar: (typeof snapshot.bars)[number], index: number, above: number, across = px) => (
    <span
      /* Not the id: the data may hold it twice. */
      key={index}
      className={styles.barLabel}
      data-bar-label={bar.subtask.id}
      data-schedule-overlay="bar label"
      /* A label is its bar: two of them intersect exactly when two
         bars do, and that is an overlap - a finding, drawn on
         purpose (CONTEXT.md, **Overlap**). */
      data-schedule-may-cover=""
      data-on={bar.on}
      style={{ left: across(bar.x), top: `${bar.y - above}px`, width: across(bar.width), height: `${bar.height}px` }}
    >
      <span className={styles.barLabelText}>{label!(bar.subtask)}</span>
    </span>
  );

  /* Placeholders stand while there is no work; blocked time is the ground it will stand on. */
  const waiting = loading && scene.data.subtasks.length === 0 && scene.data.milestones.length === 0;
  const waitingBar = (lane: string | number | undefined, line: number) => {
    const { left, width } = WAITING[line % WAITING.length]!;
    return lane !== undefined && <Skeleton height="45%" width={`${width}%`} style={{ marginLeft: `${left}%` }} />;
  };
  const nothing = snapshot.empty && !loading && <span>{empty ?? wording.scheduleEmpty}</span>;

  const column = `min(${headerWidth}px, max(120px, 28%))`;

  /* Placeholder lines before the first lanes: as many as the plot holds. */
  const lineHeight = Math.round(laneHeight * fontScale);
  const blankLines = Array.from({ length: Math.floor(snapshot.height / lineHeight) }, (_, line) => ({ key: `blank-${line}`, height: lineHeight, lane: line }));
  return (
    <ScheduleContext value={scene}>
      <div
        {...rest}
        ref={rootRef}
        role="figure"
        data-schedule-clip="schedule"
        {...name}
        className={className ? `${styles.root} ${className}` : styles.root}
        style={{ ...(height === undefined ? { height: "100%", minHeight: 400 } : { height: `${height}px` }), gridTemplateColumns: `${column} minmax(0, 1fr)`, ...style }}
      >
        {corner}
        {dayBand(px)}
        <div
          ref={headersRef}
          className={styles.headers}
          data-schedule-headers=""
          inert={covered || undefined}
          /* The rows are moved, not scrolled: where a focus scrolls the column to
             show its row, the lanes are panned by as much, so that the column and
             the plot stay in step. A row above the column's start is out of the
             reach of a scroll: the lanes are panned to it (`onFocus`), and the
             browser, which would move the page instead, is told not to. */
          onScroll={(event) => {
            const by = event.currentTarget.scrollTop;
            if (by === 0) return;
            event.currentTarget.scrollTop = 0;
            scene.scrollLanes(by);
          }}
          onFocus={(event) => {
            const name = event.target as HTMLElement;
            if (!name.hasAttribute("data-cut")) return;
            lastName.current = name;
            rove(event.currentTarget, name);
            const above = aboveColumn(event.currentTarget, name);
            if (above < 0) scene.scrollLanes(above / scaleOf(event.currentTarget));
          }}
          onKeyDown={(event) => {
            const name = event.target as HTMLElement;
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !name.hasAttribute("data-cut")) return;
            const cut = rove(event.currentTarget, name);
            const at = cut.indexOf(name);
            const to = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: cut.length - 1 }[event.key];
            if (to === undefined) return;
            event.preventDefault();
            const next = cut[Math.max(0, Math.min(cut.length - 1, to))]!;
            next.focus({ preventScroll: aboveColumn(event.currentTarget, next) < 0 });
          }}
        >
          <div className={styles.headerRun} style={{ transform: `translateY(${-snapshot.scrollY}px)` }}>
            {/* Over no lanes, as many lines as the plot holds. */}
            {loading &&
              snapshot.headers.length === 0 &&
              blankLines.map((line) => (
                <div key={line.key} className={styles.header} style={{ height: `${line.height}px`, paddingLeft: "12px" }}>
                  <Skeleton width="60%" />
                </div>
              ))}
            {snapshot.headers.map((header) => {
              const foldable = header.kind !== "lane" && header.group !== undefined;
              return (
              <div
                key={header.key}
                id={rowId(header)}
                className={styles.header}
                style={{ height: `${header.height}px`, paddingLeft: `${12 + header.depth * 12}px` }}
                data-lane={header.lane}
                data-group={header.group}
                data-row={header.kind}
                /* A header's ROW is the box its contents may not leave, not the
                   column: a label, a count or a chevron that outgrew its row. */
                data-schedule-clip={`header ${header.kind}`}
                data-fold={foldable ? "" : undefined}
                /* The whole head folds for the pointer; the chevron is what the
                   keyboard and a screen reader reach. */
                onClick={
                  foldable
                    ? (event) => {
                        /* A click in what the label opens elsewhere, on a control of its
                           own or the second of a double click is not this one's. */
                        const target = event.target as Element;
                        const control = target.closest(CONTROLS);
                        if (!event.currentTarget.contains(target) || (control !== null && event.currentTarget.contains(control))) return;
                        if (event.detail > 1) return;
                        scene.toggleGroup(header.group!);
                      }
                    : undefined
                }
                /* For the whole run of a drag: the plot marks the lane, the
                   header its name. */
                data-refused={header.lane !== undefined && refused.has(header.lane) ? "" : undefined}
              >
                {foldable && (
                  <button
                    type="button"
                    className={styles.chevron}
                    data-schedule-overlay="fold control"
                    aria-expanded={header.collapsed === false}
                    aria-controls={(controlledBy.get(header.group) ?? [rowId(header)]).join(" ")}
                    aria-label={`${header.collapsed === true ? wording.scheduleUnfoldGroup : wording.scheduleFoldGroup}: ${typeof header.label === "string" ? header.label : header.group}`}
                    onClick={() => scene.toggleGroup(header.group!)}
                  >
                    <AngleGlyph size={Math.round(9 * fontScale)} data-open={header.collapsed === false ? "" : undefined} />
                  </button>
                )}
                <HeaderName>{header.label}</HeaderName>
                {header.kind !== "lane" && (
                  <span className={styles.headerCount} data-schedule-overlay="lane count" data-lane-count={header.lanes}>
                    {wording.scheduleLaneCount(header.lanes, formats.count(header.lanes))}
                  </span>
                )}
              </div>
              );
            })}
          </div>
        </div>
        <div
          ref={plotRef}
          className={styles.plot}
          data-schedule-plot=""
          data-schedule-clip="plot"
          style={{ cursor: snapshot.cursor }}
          aria-busy={loading || undefined}
          inert={covered || undefined}
          data-stale={(snapshot.loading && !waiting) || undefined}
          /* One tab stop for the whole plot, with the application role: in
             browse mode a screen reader keeps the arrow keys for itself
             (ADR-0030). */
          tabIndex={0}
          role="application"
          aria-roledescription={wording.scheduleRoleDescription}
          {...name}
          aria-label={nameLabel === undefined ? undefined : wording.schedulePlotName(nameLabel)}
          aria-describedby={describedBy ? `${summaryId} ${describedBy}` : summaryId}
          onKeyDown={(event) => {
            if (scene.key(event.nativeEvent)) event.preventDefault();
          }}
          onFocus={(event) => scene.focus(focusVisible(event.currentTarget))}
          onBlur={() => scene.blur()}
          onPointerDown={(event) => scene.pointerDown(event.nativeEvent)}
          onPointerMove={(event) => scene.pointerMove(event.nativeEvent)}
          onPointerUp={(event) => scene.pointerUp(event.nativeEvent)}
          onPointerCancel={(event) => scene.pointerCancel(event.nativeEvent)}
          onPointerLeave={(event) => scene.pointerLeave(event.pointerType)}
          onContextMenu={(event) => scene.contextMenu(event.nativeEvent)}
          onDragOver={(event) => scene.dragOver(event.nativeEvent)}
          onDrop={(event) => scene.drop(event.nativeEvent)}
          onDragLeave={(event) => {
            /* Only when the drag really left the plot - crossing one of its own
               children fires a leave too. */
            const next = event.nativeEvent.relatedTarget;
            if (!(next instanceof Node) || !event.currentTarget.contains(next)) scene.dragLeave();
          }}
        >
          <canvas ref={dataRef} className={styles.layer} aria-hidden="true" />
          <canvas ref={overlayRef} className={styles.layer} aria-hidden="true" />
          {waiting && (
            <div className={styles.waiting} data-schedule-waiting="" aria-hidden="true" style={{ transform: `translateY(${-snapshot.scrollY}px)` }}>
              {(snapshot.headers.length > 0 ? snapshot.headers : blankLines).map((row, line) => (
                <div key={row.key} className={styles.waitingLine} style={{ height: `${row.height}px` }}>
                  {waitingBar(row.lane, line)}
                </div>
              ))}
            </div>
          )}
          {nothing && (
            <span className={styles.empty} data-schedule-empty="">
              {nothing}
            </span>
          )}
          {snapshot.grips.map((grip) => (
            <span
              key={grip.kind}
              data-grip={grip.kind}
              data-schedule-overlay={`${grip.kind} grip`}
              aria-hidden="true"
              className={styles.grip}
              style={{ left: `${grip.x}px`, top: `${grip.y}px`, height: `${grip.height}px` }}
            />
          ))}
          {label !== undefined && snapshot.bars.map((bar, index) => barSpan(bar, index, 0))}
          {tooltip !== false && snapshot.tooltip !== null && (
            <span
              ref={tooltipRef}
              role="tooltip"
              popover="manual"
              className={styles.tooltip}
              data-schedule-tooltip=""
              data-schedule-overlay="tooltip"
            >
              {typeof tooltip === "function" ? tooltip(snapshot.tooltip.target) : <ScheduleTooltipContent target={snapshot.tooltip.target} />}
            </span>
          )}
          {ghost !== null && (
            <span
              ref={ghostRef}
              className={styles.ghostLabel}
              data-ghost=""
              data-schedule-overlay="ghost label"
              data-findings={[ghost.overlap ? "overlap" : "", ghost.violated ? "violated-dependency" : ""].filter(Boolean).join(" ")}
              data-refused={ghost.refused ? "" : undefined}
              data-blocked={ghost.blocked ? "" : undefined}
              style={{
                left: `${ghostAt.x}px`,
                top: `${ghostAt.y}px`,
                visibility: ghostAt.at === ghostKey ? undefined : "hidden",
              }}
            >
              {/* The times alone only where the view and the ghost are one day. */}
              {[ghost.to, summary.from, summary.to - 1].every((at) => formats.date(new Date(at)) === formats.date(new Date(ghost.from)))
                ? wording.scheduleGhostTimes(timeText(formats, ghost.from), timeText(formats, ghost.to))
                : spanText(ghost.from, ghost.to, date)}
              {ghost.refused && <span className={styles.refusal}>{wording.scheduleLaneRefused}</span>}
              {ghost.blocked && <span className={styles.refusal}>{wording.scheduleBlockedTime}</span>}
              {ghost.overlap && <span className={styles.finding}>{wording.scheduleOverlap}</span>}
              {ghost.violated && <span className={styles.finding}>{wording.scheduleViolatedDependency}</span>}
            </span>
          )}
          {/* The ring is drawn inside the plot, not around it: the plot meets
              the root's clipped edge on the right, where an outer ring would be
              cut away. */}
          <span className={styles.focusRing} aria-hidden="true" />
        </div>
        <div className={`${styles.corner} ${styles.cornerBottom}`} />
        {tickBand(px)}
        {/* Beside the plot and out of the grid's flow (absolutely placed). */}
        <VisuallyHidden aria-live="polite">
          {spoken?.refused !== undefined && (
            <span key={`refused-${spoken.count}`}>{spoken.refused === "lane" ? wording.scheduleLaneRefused : wording.scheduleInBlockedTime(undefined)}</span>
          )}
          {spoken?.gone === true && <span key={spoken.count}>{wording.scheduleDragGone}</span>}
          {spoken?.span !== undefined && <span key={spoken.count}>{wording.scheduleVisibleRange(instant(spoken.span[0], spokenDate), instant(spoken.span[1], spokenDate))}</span>}
          {spoken?.selected !== undefined && spoken.target === null && (
            <span key={spoken.count}>{spoken.selected ? wording.scheduleSelected : wording.scheduleNotSelected}</span>
          )}
          {spoken !== null && spoken.target !== null && (
            <ScheduleReadout
              key={spoken.count}
              target={spoken.target}
              lead={spoken.lead}
              selected={spoken.selected}
              date={spokenDate}
              lane={spoken.lane === null ? null : (scene.data.lanes.find((lane) => lane.id === spoken.lane)?.label ?? spoken.lane)}
            />
          )}
        </VisuallyHidden>
        {/* The server snapshot knows no lanes, so its counts would be false: the
            sentence waits for the first snapshot the scene makes after mount. */}
        <VisuallyHidden id={summaryId}>
          {snapshot === scene.getServerSnapshot()
            ? keyHelp
            : [
                /* No counts of a plan that is still on its way. */
                ...(loading
                  ? []
                  : [
                      `${wording.scheduleSummary({ ...summary, from: instant(summary.from), to: instant(summary.to) }, {
                        lanes: formats.count(summary.lanes),
                        subtasks: formats.count(summary.subtasks),
                        overlaps: formats.count(summary.overlaps),
                        violated: formats.count(summary.violated),
                        blocked: formats.count(summary.blocked),
                        milestones: formats.count(summary.milestones),
                        blockedTimes: formats.count(summary.blockedTimes),
                      })}${zoneLabel === null ? "" : ` ${zoneLabel}.`}`,
                    ]),
                ...(nowAt === null ? [] : [presentText(formats, wording, nowAt, scene.data.extent, [summary.from, summary.to])]),
                keyHelp,
              ].join(" ")}
        </VisuallyHidden>
        {/* After the plot, so that the table's key follows it in the tab
            order; the parts that declare render nothing, the table lays
            itself over the grid. */}
        {children}
        {paper > 0 && (
          <table ref={sheetsRef} className={styles.sheets} role="presentation" data-schedule-sheets="" style={{ "--_schedule-column": column } as CSSProperties}>
            <thead>
              <tr>
                <td>
                  <div className={styles.sheetLine}>
                    {corner}
                    {dayBand(share)}
                  </div>
                </td>
              </tr>
            </thead>
            <tbody>
              {/* The plot's line for nothing, in a row of its own above the lanes. */}
              {nothing && (
                <tr>
                  <td>
                    <div className={styles.sheetLine}>
                      <div className={styles.header} />
                      <div className={styles.sheetEmpty} data-schedule-empty="">
                        {nothing}
                      </div>
                    </div>
                  </td>
                </tr>
              )}
              {snapshot.headers.map((header, line) => (
                <tr key={header.key} data-row={header.kind}>
                  <td>
                    <div className={styles.sheetLine} style={{ height: `${header.height}px` }}>
                      <div className={styles.header} style={{ paddingLeft: `${12 + header.depth * 12}px` }} data-row={header.kind}>
                        <span className={styles.headerLabel}>{header.label}</span>
                        {header.kind !== "lane" && <span className={styles.headerCount}>{wording.scheduleLaneCount(header.lanes, formats.count(header.lanes))}</span>}
                      </div>
                      <div className={styles.sheetRow} data-schedule-row="">
                        <canvas key={paper} aria-hidden="true" />
                        {waiting && (
                          <div className={`${styles.waiting} ${styles.waitingLine}`} data-schedule-waiting="" aria-hidden="true">
                            {waitingBar(header.lane, line)}
                          </div>
                        )}
                        {label !== undefined &&
                          snapshot.bars.map((bar, index) => (bar.y >= header.top && bar.y < header.top + header.height ? barSpan(bar, index, header.top, share) : null))}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>
                  <div className={styles.sheetLine}>
                    <div className={`${styles.corner} ${styles.cornerBottom}`} />
                    {tickBand(share)}
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </ScheduleContext>
  );
}

/** Whose click in a group's head is its own. A cut name is a tab stop, not a control. */
const CONTROLS = "a[href], button, input, select, textarea, label, summary, [role=button], [contenteditable], [tabindex]:not([data-cut])";

/* A lane's or group's name. Where the column cuts it, it is a tab stop and a
   tooltip carries the whole text, for the pointer, the keys and a held finger;
   a whole name is plain text, though one that becomes whole under the focus
   keeps it until it leaves. The cut ones are one tab stop (`rove`). The same
   elements either way: what stands in a label keeps its state. */
function HeaderName({ children }: { children: ReactNode }): ReactNode {
  const [element, setElement] = useState<HTMLSpanElement | null>(null);
  const [whole, setWhole] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  useLayoutEffect(() => {
    if (element === null) return;
    /* Without what is hidden from a screen reader: an Avatar's initials beside
       a name are not part of it. */
    const text = () => {
      const copy = element.cloneNode(true) as HTMLElement;
      for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
      return copy.textContent?.trim() || null;
    };
    const measure = () => setWhole(element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight ? text() : null);
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(element);
    return () => resized.disconnect();
  }, [element, children]);
  return (
    <Tooltip content={whole}>
      <span
        ref={setElement}
        className={styles.headerLabel}
        data-schedule-overlay="header label"
        data-cut={whole === null ? undefined : ""}
        tabIndex={whole === null && !focused ? undefined : -1}
        onFocus={(event) => setFocused(event.target === event.currentTarget)}
        onBlur={() => setFocused(false)}
      >
        {children}
      </span>
    </Tooltip>
  );
}

/* The cut names of one schedule are one tab stop, the one last focused or else
   the first: a plan with many would otherwise put as many stops before the
   plot. Says which names there are. */
function rove(column: HTMLElement, last: Element | null): HTMLElement[] {
  const cut = [...column.querySelectorAll<HTMLElement>("[data-cut]")];
  const stop = cut.find((name) => name === last) ?? cut[0];
  for (const name of cut) name.tabIndex = name === stop ? 0 : -1;
  return cut;
}

/** How far a name's row begins above the column that clips it: negative where it does. */
function aboveColumn(column: HTMLElement, name: HTMLElement): number {
  return name.parentElement!.getBoundingClientRect().top - column.getBoundingClientRect().top;
}

/** Did the focus come by keyboard? A click focuses the plot too, and must not
    start the walk. Where the selector is unknown, it is taken as yes. */
function focusVisible(el: HTMLElement): boolean {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true;
  }
}
