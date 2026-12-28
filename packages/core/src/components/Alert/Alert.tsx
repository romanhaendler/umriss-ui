/* A message that stays put in the page, where a toast would carry it away.
   The role follows the tone, not the caller: warning and danger interrupt the
   screen reader, the others do not. */

import { useLayoutEffect, useRef } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { activeIn } from "../../lib/activeIn";
import { firstTabStop, focusNearest, stopsAfter, stopsBefore } from "../../lib/firstTabStop";
import { givingBack } from "../../lib/focusReturn";
import { cx } from "../../lib/cx";
import type { RefProp } from "../../lib/refProp";
import styles from "./Alert.module.css";
import { useWording } from "../../lib/language";
import { CrossGlyph, ToneGlyph } from "../../lib/glyphs";
import { roleFromTone } from "../../lib/roleFromTone";

/** How urgent an alert is; it also decides whether a screen reader is
    interrupted. */
export type AlertTone = "neutral" | "accent" | "success" | "warning" | "danger";

/* `title` shadows the HTML attribute of the same name - the same omission as
   on CardHeader, so that the heading can take arbitrary nodes. */
/** The props of `Alert`: a div's attributes, with `title` taking a heading
    node instead of the HTML attribute. */
export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, "title">, RefProp<HTMLDivElement> {
  /** How urgent the message is. Only `warning` and `danger` interrupt the
      screen reader - the other two report politely. */
  tone?: AlertTone;
  /** Heading; without it the body text carries the message on its own. */
  title?: ReactNode;
  /** Actions below the text, e.g. "Try again". */
  actions?: ReactNode;
  /** Shows a dismiss cross and calls this. */
  onDismiss?: () => void;
  /** Label of the dismiss cross.
      @default the wording's "Close message" */
  dismissLabel?: string;
}

/** A message that stays put in the page - for what a toast would carry away
    too soon. Warning and danger interrupt the screen reader, the other tones
    report politely. */
export function Alert({ ref, tone = "neutral", title, actions, onDismiss, dismissLabel, className, children, ...rest }: AlertProps) {
  const wording = useWording();
  const { role, live } = roleFromTone[tone];
  const hasTitle = title !== undefined && title !== null && title !== false && title !== "";

  /* The alert whose cross was used. When it leaves, the focus it held goes on
     instead of falling to the start of the page. */
  const dismissed = useRef<HTMLElement | null>(null);
  useLayoutEffect(
    () => () => {
      const alert = dismissed.current;
      if (!alert || !alert.contains(activeIn(alert))) return;
      const before = stopsBefore(alert);
      const after = stopsAfter(alert);
      const parent = alert.parentElement;
      // After the commit has taken the alert out of the document.
      queueMicrotask(() => {
        const active = activeIn(parent);
        if (alert.isConnected || (active && active !== document.body)) return;
        /* What follows the alert's old place is read now: a button that took
           its place was not there before. */
        const anchor = [...before].reverse().find((stop) => stop.isConnected);
        const taken = parent?.isConnected ? firstTabStop(parent) : null;
        const stops = [...before, ...(anchor ? stopsAfter(anchor) : [...after, ...(taken ? [taken] : [])])];
        givingBack(() => focusNearest(stops));
      });
    },
    [],
  );

  return (
    <div
      ref={ref}
      role={role}
      aria-live={live}
      className={cx(styles.alert, styles[tone], hasTitle && styles.titled, className)}
      {...rest}
    >
      <ToneGlyph tone={tone} className={styles.glyph} />
      <div className={styles.content}>
        {hasTitle && <p className={styles.title}>{title}</p>}
        {children && (
          <div className={styles.text} data-prose="">
            {children}
          </div>
        )}
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          aria-label={dismissLabel ?? wording.closeToast}
          className={styles.close}
          onClick={(event) => {
            dismissed.current = event.currentTarget.parentElement;
            onDismiss();
          }}
        >
          <CrossGlyph />
        </button>
      )}
    </div>
  );
}
