/* Removable label.

   One sits ready-made inside the MultiSelect - reachable only if one uses a
   MultiSelect. Here it stands for itself: filter bars, chosen values,
   assignments.

   Delimitation from the badge: the badge is a statement about a state and is
   not operable. The tag is a control.

   Operation within the group: exactly one tab stop for the whole group, arrow
   keys travel, Delete and Backspace remove. After removing, the focus travels
   to the neighbour - otherwise it falls back to the start of the page. */

import { activeIn } from "../../lib/activeIn";
import { createContext, useCallback, useContext, useEffect, useId, useRef } from "react";
import type { HTMLAttributes, KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { chorded } from "../../lib/chorded";
import { cx } from "../../lib/cx";
import type { RefProp } from "../../lib/refProp";
import { mergeRefs } from "../../lib/mergeRefs";
import { focusNearest, stopsAfter, stopsBefore } from "../../lib/firstTabStop";
import styles from "./Tag.module.css";
import { useWording } from "../../lib/language";
import { CrossGlyph } from "../../lib/glyphs";

/* A key's name as `aria-keyshortcuts` takes it, the same in every language. */
const REMOVE_KEY = "Delete";

/** What a tag stands for - never the only statement, its text says it too. */
export type TagTone = "neutral" | "accent" | "success" | "warning" | "danger";

/* The context carries no state: the tag only asks whether it stands inside a
   group. On that depends whether it reports itself as a list entry and who
   manages its tab stop – inside the group, the group does. */
const TagGroupContext = /* @__PURE__ */ createContext<boolean>(false);

/* ------------------------------------------------------------------ */
/* TagGroup – roving tabindex across the tags                          */
/* ------------------------------------------------------------------ */

/** The props of `TagGroup`: a div's attributes, with a required name. */
export interface TagGroupProps extends HTMLAttributes<HTMLDivElement>, RefProp<HTMLDivElement> {
  /** Label of the group for the screen reader. */
  "aria-label": string;
}

/** A list of `Tag`s with one tab stop: the arrow keys move between them, and
    the focus stays in the group when one is removed. */
export function TagGroup({ ref, className, children, onKeyDown, onFocus, ...rest }: TagGroupProps) {
  const groupRef = useRef<HTMLDivElement>(null);

  const tags = useCallback(
    () => Array.from(groupRef.current?.querySelectorAll<HTMLElement>("[data-tag]") ?? []),
    [],
  );

  /* Exactly one tab stop for the whole group, managed on the DOM: the group
     does not know its children. */
  const setTabStop = useCallback(
    (active: HTMLElement | undefined) => {
      const all = tags();
      const target = active ?? all[0];
      for (const tag of all) {
        tag.tabIndex = tag === target ? 0 : -1;
      }
    },
    [tags],
  );

  // After every pass: a newly added tag must not stand at 0.
  useEffect(() => {
    const all = tags();
    const alreadyActive = all.find((tag) => tag.tabIndex === 0);
    setTabStop(alreadyActive);
  });

  const handleFocus = (event: React.FocusEvent<HTMLDivElement>) => {
    onFocus?.(event);
    const containing = tags().find((tag) => tag.contains(event.target));
    if (containing) setTabStop(containing);
  };

  // The navigation reads the tags out of the DOM, so the order holds when the caller re-sorts.
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || chorded(event)) return;

    const all = tags();
    if (all.length === 0) return;
    const index = all.findIndex((tag) => tag.contains(activeIn(tag)));
    if (index === -1) return;

    const moveTo = (target: HTMLElement | undefined) => {
      if (!target) return;
      event.preventDefault();
      setTabStop(target);
      target.focus();
    };

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      moveTo(all[(index + 1) % all.length]);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      moveTo(all[(index - 1 + all.length) % all.length]);
    } else if (event.key === "Home") {
      moveTo(all[0]);
    } else if (event.key === "End") {
      moveTo(all[all.length - 1]);
    }
  };

  return (
    <div
      ref={mergeRefs(groupRef, ref)}
      role="list"
      className={cx(styles.group, className)}
      onKeyDown={handleKeyDown}
      onFocus={handleFocus}
      {...rest}
    >
      <TagGroupContext value={true}>{children}</TagGroupContext>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tag                                                                 */
/* ------------------------------------------------------------------ */

/** The props of `Tag`. */
export interface TagProps extends Omit<HTMLAttributes<HTMLSpanElement>, "onRemove">, RefProp<HTMLSpanElement> {
  /** What the label stands for. The tone is never the only information: the
      text beside it says the same thing once more. */
  tone?: TagTone;
  /** The text of the label – short enough to stand on one line. */
  children: ReactNode;
  /** Makes the tag removable. Without this it is a pure label. */
  onRemove?: () => void;
  /**
   * Label of the remove key. Needed as soon as the content is not text –
   * no sentence can be formed out of a node.
   */
  removeLabel?: string;
  /** Takes the remove key away from the tag without hiding it: disabled is a
      statement about the key and not about the label. */
  disabled?: boolean;
}

/** A short label with a tone; with `onRemove` it carries a cross that removes
    it. Inside a `TagGroup` it is a list entry, and Delete or Backspace remove
    it too. */
export function Tag({ ref, tone = "neutral", children, onRemove, removeLabel, disabled = false, className, onKeyDown, ...rest }: TagProps) {
  const inGroup = useContext(TagGroupContext);
  const wording = useWording();
  const removable = Boolean(onRemove) && !disabled;
  const textId = useId();
  /* The focus stop is named by the label, unless the caller names it. */
  const named = rest["aria-label"] !== undefined || rest["aria-labelledby"] !== undefined;

  /* A label can only be derived from text. With anything else the key is
     named after its function alone; `removeLabel` is more precise. */
  const label =
    removeLabel ??
    (typeof children === "string" ? wording.removeTag(children) : wording.remove);

  // Focus the neighbour after removing, or the focus falls to the start of the page.
  const removeWithFocus = (element: HTMLElement | null) => {
    if (!element) {
      onRemove?.();
      return;
    }
    const group = element.closest('[role="list"]');
    const tags = Array.from(group?.querySelectorAll<HTMLElement>("[data-tag]") ?? []);
    const index = tags.indexOf(element);
    const neighbour = tags[index + 1] ?? tags[index - 1];
    /* No removable tag is left beside it: the tab stop before is the way back,
       else the one after. */
    const stops = !neighbour && element.contains(activeIn(element)) ? [...stopsAfter(element), ...stopsBefore(element)] : [];
    onRemove?.();
    requestAnimationFrame(() => {
      if (neighbour) return neighbour.focus();
      /* A caller that kept the tag keeps the focus where it is. */
      if (element.isConnected) return;
      /* One that placed the focus itself keeps it there. */
      const active = activeIn(stops.at(-1));
      if (!active || active === document.body) focusNearest(stops);
    });
  };

  /* Composed with the caller's, as the group does it: `rest` would replace
     it, and Delete and Backspace would remove nothing. */
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLSpanElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || !removable) return;
    if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      removeWithFocus(event.currentTarget);
    }
  };

  return (
    <span
      ref={ref}
      data-tag={removable ? "" : undefined}
      // Standing alone, a focus stop needs a role to carry its name.
      role={inGroup ? "listitem" : removable ? "group" : undefined}
      aria-labelledby={removable && !named ? textId : undefined}
      aria-keyshortcuts={removable ? REMOVE_KEY : undefined}
      // Being switched off is more than a class: the accessibility tree needs the statement.
      aria-disabled={disabled || undefined}
      /* Inside the group, the group manages the tab stop – here stands only
         the initial value, so that nothing blinks before the first effect. */
      tabIndex={removable ? (inGroup ? -1 : 0) : undefined}
      className={cx(
        styles.tag,
        styles[tone],
        removable && styles.removable,
        disabled && styles.disabled,
        className,
      )}
      {...rest}
      onKeyDown={handleKeyDown}
    >
      <span id={textId} className={styles.text}>
        {children}
      </span>
      {removable && (
        <button
          type="button"
          // The tag itself carries the tab stop; the key is the gesture for it
          // and would only be in the way as a second stop.
          tabIndex={-1}
          aria-label={label}
          className={styles.remove}
          onClick={(event) => {
            event.stopPropagation();
            /* The second click of a double click lands on the next tag's cross,
               which has slid under the pointer. */
            if (event.detail > 1) return;
            removeWithFocus(event.currentTarget.closest("[data-tag]") as HTMLElement | null);
          }}
        >
          <CrossGlyph size={8} />
        </button>
      )}
    </span>
  );
}
