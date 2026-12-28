import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef } from "react";
import { Badge, Button, VisuallyHidden, announce, useFormats, useFreshness, useWording, warnOnce } from "@umriss-ui/core";
import type { FreshnessAges, FreshnessReading } from "@umriss-ui/core";
import { PRIORITIES, floodText, isWaiting, raisedText } from "./alarmModel";
import type { AlarmProjection, AlarmRow, Priority } from "./alarmModel";
import { PriorityMark, priorityWord } from "./PriorityMark";
import styles from "./AlarmBanner.module.css";

/** What `onAnnunciate` reports: an alarm that was not waiting before now is (with the highest priority among those), or the last waiting alarm is gone. */
export type AlarmAnnunciation = { kind: "new"; priority: Priority } | { kind: "cleared" };

/* For so long after an acknowledgement put another alarm under the button, a key acknowledges nothing. */
const SETTLE_MS = 500;

/** Props of `AlarmBanner`; the rest go to its root `<section>`. */
export interface AlarmBannerProps extends Omit<ComponentPropsWithRef<"section">, "children"> {
  /** The projection of an `alarmModel` call WITHOUT a filter. A filter in the list must never hide the worst alarm from the banner. */
  view: AlarmProjection;
  /** Reports the shown alarm's id, as `[id]`. The button stands only with this handler; the banner applies nothing. */
  onAcknowledge?: (ids: readonly string[]) => void;
  /** Called by "Open list", which stands only with this handler. */
  onOpen?: () => void;
  /**
   * The cue for sound: `{ kind: "new", priority }` when alarms that are active, unacknowledged and in service were not so in the previous projection (a shelving that ran out counts), `{ kind: "cleared" }` when the last such alarm is gone. Derived by comparing the ids of one projection with the last; there is no timer and the first render fires nothing. The horn, its repetition and a silence button are the application's.
   * Placing the banner sticky is the host's layout: `position: sticky; top: 0`.
   */
  onAnnunciate?: (event: AlarmAnnunciation) => void;
  /** When the data was true. */
  asOf?: Date | number | null;
  /** From when the data counts as stale and from when as disconnected. Without them the banner shows no freshness. Every alarm stays shown and counted either way. */
  ages?: FreshnessAges;
  /** The old name of `ages`.
      @deprecated since 0.58 - use ages. */
  freshness?: FreshnessAges;
}

/**
 * The worst active, unacknowledged alarm in service on every screen, the count per priority, and one tap to the list or to acknowledge. It interrupts a screen reader only for a new alarm of higher priority than the one shown, never for a count.
 */
export function AlarmBanner({ asOf, ages: given, freshness, ...rest }: AlarmBannerProps) {
  if (freshness !== undefined) warnOnce("@umriss-ui/alarms", "deprecated:AlarmBanner freshness", "AlarmBanner freshness is deprecated and goes in the next major release; use ages.");
  const ages = given ?? freshness;
  if (asOf === undefined || ages === undefined) return <Body {...rest} reading={null} />;
  return <WithFreshness {...rest} asOf={asOf} ages={ages} />;
}

function WithFreshness({ asOf, ages, ...rest }: Omit<AlarmBannerProps, "asOf" | "ages" | "freshness"> & { asOf: Date | number | null; ages: FreshnessAges }) {
  return <Body {...rest} reading={useFreshness(asOf, ages)} />;
}

function Body({
  view,
  onAcknowledge,
  onOpen,
  onAnnunciate,
  reading,
  className,
  ref,
  ...rest
}: Omit<AlarmBannerProps, "asOf" | "ages" | "freshness"> & { reading: FreshnessReading | null }) {
  const wording = useWording();
  const formats = useFormats();
  const rows = view.filtered.filter(isWaiting);
  /* The most urgent by rank, whatever order the host sorted the view in; on a tie the view's order decides. */
  const worst = rows.reduce<AlarmRow | undefined>((a, b) => (a === undefined || b.rank < a.rank ? b : a), undefined);
  const lost = reading?.freshness === "lost";

  const id = useId();
  /* The alarm acknowledged from this banner's button, until another stands in
     its place: that one, or that none waits, is then said. */
  const acknowledged = useRef<{ id: string; at: Element | null } | null>(null);
  /* Only this button's own press starts it: in a flood another alarm is the
     worst every moment, and no key would ever count. */
  const movedAt = useRef(-Infinity);
  /* The alarm a Space went down on: it presses when it comes up. */
  const spaceOn = useRef<string | null>(null);
  useLayoutEffect(() => {
    const own = acknowledged.current;
    if (own === null || own.id === worst?.id) return;
    acknowledged.current = null;
    movedAt.current = performance.now();
    /* It still waits: the host has not taken it, and the worse one that came is the alert's to say. */
    if (rows.some((row) => row.id === own.id)) return;
    /* Named as its mark and row name it: it is no new alarm. */
    const next = worst && `${wording.alarmPriorityName(PRIORITIES.indexOf(worst.priority) + 1, priorityWord(worst.priority, wording))}: ${worst.type.label} ${raisedText(worst, formats)}`;
    announce(next ?? (lost ? wording.alarmBannerDisconnected : wording.alarmBannerNone), own.at);
  });

  /* The ids and the best rank of the previous projection; null until the first one has been seen, so that the first render says and fires nothing. */
  const before = useRef<{ ids: Set<string>; rank: number } | null>(null);
  /* With the id it names: an alert that no longer waits is emptied, so that the
     same text is a change, and spoken, when the alarm comes back. */
  const [alert, setAlert] = useState<{ id: string; text: string } | null>(null);
  /* The button that was pressed leaves with the last waiting alarm; the focus
     it held goes on to "Open list", without one to the banner itself. */
  const acknowledgeButton = useRef<HTMLButtonElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  /* The banner the button was pressed in, while the focus is on its way. */
  const pressed = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const banner = pressed.current;
    if (!banner) return;
    const { activeElement, body } = document;
    if (acknowledgeButton.current) {
      if (activeElement !== acknowledgeButton.current) pressed.current = null;
      return;
    }
    pressed.current = null;
    if (activeElement !== null && activeElement !== body) return;
    if (openButton.current) openButton.current.focus();
    else {
      banner.tabIndex = -1;
      banner.focus({ preventScroll: true });
    }
  });

  useEffect(() => {
    const ids = new Set(rows.map((row) => row.id));
    const rank = worst?.rank ?? Infinity;
    const previous = before.current;
    before.current = { ids, rank };
    if (previous === null) return;
    setAlert((current) => (current === null || ids.has(current.id) ? current : null));
    const added = rows.filter((row) => !previous.ids.has(row.id));
    const best = added.reduce<AlarmRow | undefined>((a, b) => (a === undefined || b.rank < a.rank ? b : a), undefined);
    if (best !== undefined) {
      onAnnunciate?.({ kind: "new", priority: best.priority });
      if (best.rank < previous.rank) setAlert({ id: best.id, text: `${wording.alarmBannerAlert(priorityWord(best.priority, wording).toLowerCase(), best.type.label)}, ${raisedText(best, formats)}` });
    } else if (previous.ids.size > 0 && ids.size === 0) {
      onAnnunciate?.({ kind: "cleared" });
    }
    // Only a new projection is compared; the rows follow from it, and a new handler alone must not fire the cue.
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section aria-label={wording.alarmBanner} {...rest} ref={ref} className={className ? `${styles.banner} ${className}` : styles.banner}>
      {worst === undefined ? (
        <span className={styles.none} data-lost={lost ? "" : undefined}>
          {lost ? wording.alarmBannerDisconnected : wording.alarmBannerNone}
        </span>
      ) : (
        <>
          <span className={styles.worst}>
            <PriorityMark id={`${id}-mark`} priority={worst.priority} lifecycle={worst.lifecycle} availability={worst.availability} />
            <span id={`${id}-name`}>{worst.type.label}</span>
            <span className={styles.time}>{raisedText(worst, formats)}</span>
          </span>
          {rows.length > 1 && <span className={styles.more}>{wording.alarmBannerMore(rows.length - 1, formats.count(rows.length - 1))}</span>}
          <span className={styles.counts}>
            {PRIORITIES.filter((p) => view.unacknowledgedByPriority[p] > 0).map((p) => (
              <span key={p} role="group" className={styles.count} aria-label={`${wording.alarmPriorityName(PRIORITIES.indexOf(p) + 1, priorityWord(p, wording))}: ${formats.count(view.unacknowledgedByPriority[p])}`}>
                <PriorityMark priority={p} lifecycle="active-unacknowledged" aria-hidden="true" role="presentation" />
                <span aria-hidden="true">{formats.count(view.unacknowledgedByPriority[p])}</span>
              </span>
            ))}
          </span>
        </>
      )}
      {view.flood !== null && <Badge tone="warning">{floodText(view.flood, view.rate, wording, formats.count)}</Badge>}
      {/* Beside the sentence that already says the line is down, the age alone. */}
      {reading !== null && (
        <span className={styles.asOf} data-freshness={reading.freshness}>
          {lost && worst === undefined
            ? reading.age !== null && formats.relative(reading.age)
            : `${reading.freshness === "lost" ? wording.freshnessDisconnected : reading.freshness === "stale" ? wording.freshnessStale : wording.freshnessFresh}${reading.age === null ? "" : ` · ${formats.relative(reading.age)}`}`}
        </span>
      )}
      {(onOpen !== undefined || (worst !== undefined && onAcknowledge !== undefined)) && (
        <span className={styles.actions}>
          {worst !== undefined && onAcknowledge !== undefined && (
            /* Only what was seen is acknowledged: the second click of a double
               click, a held key and a key pressed again at once would take the
               alarm that moved up. Only Enter is stopped when held: a held Tab
               has to move on. */
            <Button
              ref={acknowledgeButton}
              size="sm"
              aria-describedby={`${id}-mark ${id}-name`}
              onKeyDown={(event) => {
                const early = (event.key === "Enter" || event.key === " ") && performance.now() - movedAt.current < SETTLE_MS;
                if ((event.repeat && event.key === "Enter") || early) event.preventDefault();
                if (event.key === " " && !event.repeat) spaceOn.current = early ? null : worst.id;
              }}
              onKeyUp={(event) => event.key === " " && spaceOn.current !== worst.id && event.preventDefault()}
              onClick={(event) => {
                if (event.detail > 1) return;
                const banner = event.currentTarget.closest("section");
                pressed.current = document.activeElement === event.currentTarget ? banner : null;
                acknowledged.current = { id: worst.id, at: banner };
                onAcknowledge([worst.id]);
              }}
            >
              {wording.alarmAcknowledge}
            </Button>
          )}
          {onOpen !== undefined && (
            <Button ref={openButton} size="sm" variant="ghost" onClick={onOpen}>
              {wording.alarmBannerOpen}
            </Button>
          )}
        </span>
      )}
      <VisuallyHidden role="alert">{alert?.text}</VisuallyHidden>
    </section>
  );
}
