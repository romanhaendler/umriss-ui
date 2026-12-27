import { createContext, useCallback, useContext, useId, useLayoutEffect, useRef, useState } from "react";
import { activeIn } from "../../lib/activeIn";
import type { ButtonHTMLAttributes, HTMLAttributes, KeyboardEvent as ReactKeyboardEvent } from "react";
import { chorded } from "../../lib/chorded";
import { cx } from "../../lib/cx";
import { idPart } from "../../lib/idPart";
import { keepFocus } from "../../lib/keepFocus";
import { mergeRefs } from "../../lib/mergeRefs";
import type { RefProp } from "../../lib/refProp";
import styles from "./Tabs.module.css";

interface TabsContextValue {
  value: string;
  onChange: (value: string) => void;
  idBase: string;
}

const TabsContext = /* @__PURE__ */ createContext<TabsContextValue | null>(null);

function useTabs(component: string): TabsContextValue {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error(`${component} must be used inside <Tabs>.`);
  }
  return context;
}

/* ------------------------------------------------------------------ */
/* Tabs – controlled through value + onValueChange, or on their own   */
/* from defaultValue.                                                 */
/* ------------------------------------------------------------------ */

/** The props of `Tabs`. */
export interface TabsProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue">,
    RefProp<HTMLDivElement> {
  /** The value of the visible tab. Controlled, `Tabs` remember nothing, so
      that the tab can come out of an address. */
  value?: string;
  /** Uncontrolled: the tab that stands first. Afterwards the choice belongs
      to the tabs - for a switch no address and no handler needs to know. */
  defaultValue?: string;
  /** Receives the value of the chosen tab. Controlled, the tab switches only
      once `value` follows; uncontrolled it is merely a message. */
  onValueChange?: (value: string) => void;
}

/** Tabs: a `TabList` of `Tab`s and one `TabPanel` per value. Controlled
    through `value` and `onValueChange`, or uncontrolled from `defaultValue`. */
export function Tabs({ ref, value, defaultValue, onValueChange, className, children, ...rest }: TabsProps) {
  const idBase = useId();
  const [ownValue, setOwnValue] = useState(defaultValue ?? "");
  const controlled = value !== undefined;
  const change = (next: string) => {
    if (!controlled) setOwnValue(next);
    onValueChange?.(next);
  };

  return (
    <div ref={ref} className={className} {...rest}>
      <TabsContext value={{ value: controlled ? value : ownValue, onChange: change, idBase }}>
        {children}
      </TabsContext>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* TabList – the arrow keys switch and activate                        */
/* ------------------------------------------------------------------ */

/** Brings `tab` into view by the list's own scroll position: `scrollIntoView`
    and `focus()` would scroll the page too. */
function reveal(list: HTMLElement, tab: HTMLElement) {
  const start = tab.offsetLeft;
  const end = start + tab.offsetWidth;
  if (start < list.scrollLeft) list.scrollLeft = start;
  else if (end > list.scrollLeft + list.clientWidth) list.scrollLeft = end - list.clientWidth;
}

/** The row of `Tab`s inside `Tabs`. The arrow keys, Home and End move
    between the tabs and choose them. */
export function TabList({
  ref,
  className,
  children,
  onKeyDown,
  ...rest
}: HTMLAttributes<HTMLDivElement> & RefProp<HTMLDivElement>) {
  const tabs = useTabs("TabList");
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  /* What the last measurement saw. The list is brought to the chosen tab only
     when that changes, not on every commit: a person may have scrolled it. */
  const seen = useRef("");

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const selectedTab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    const geometry = selectedTab
      ? `${selectedTab.offsetLeft} ${selectedTab.offsetWidth} ${list.clientWidth}`
      : "";
    if (geometry === seen.current) return;
    seen.current = geometry;
    setIndicator(selectedTab ? { left: selectedTab.offsetLeft, width: selectedTab.offsetWidth } : null);
    if (selectedTab) reveal(list, selectedTab);
  }, []);

  /* After every commit - value, labels, tabs added - and whenever the list or
     a tab changes its size without one: a font that arrives, a narrower
     window, a list first mounted under `display: none`. */
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    measure();
    const tabElements = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    /* A value that names no enabled tab would leave the list without a tab
       stop: the first one takes it. Without any value every tab is one. */
    if (tabs.value !== "") {
      const enabled = tabElements.filter((tab) => !tab.disabled);
      const stop = enabled.find((tab) => tab.getAttribute("aria-selected") === "true") ?? enabled[0];
      for (const tab of tabElements) tab.tabIndex = tab === stop ? 0 : -1;
    }
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const element of [list, ...tabElements]) observer.observe(element);
    return () => observer.disconnect();
  });

  useLayoutEffect(() => {
    if (listRef.current) return keepFocus(listRef.current, '[role="tab"]:not([disabled])');
  }, []);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    if (chorded(event)) return;
    const enabledTabs = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])'),
    );
    if (enabledTabs.length === 0) return;
    const index = enabledTabs.findIndex((tab) => tab === activeIn(tab));
    event.preventDefault();

    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % enabledTabs.length;
    if (event.key === "ArrowLeft") next = (index - 1 + enabledTabs.length) % enabledTabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = enabledTabs.length - 1;
    const target = enabledTabs[next];
    if (!target) return;
    target.focus({ preventScroll: true });
    reveal(event.currentTarget, target);
    target.click();
  };

  return (
    <div
      ref={mergeRefs(listRef, ref)}
      className={cx(styles.list, className)}
      {...rest}
      role="tablist"
      onKeyDown={handleKeyDown}
    >
      {children}
      {indicator && (
        <span
          aria-hidden="true"
          className={styles.indicator}
          style={{ left: indicator.left, width: indicator.width }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tab                                                                 */
/* ------------------------------------------------------------------ */

/** The props of `Tab`. */
export interface TabProps extends ButtonHTMLAttributes<HTMLButtonElement>, RefProp<HTMLButtonElement> {
  /** The value this tab reports – and under which its panel stands. */
  value: string;
}

/** One tab of a `TabList`; choosing it shows the `TabPanel` of the same
    `value`. */
export function Tab({ ref, value, className, children, onClick, ...rest }: TabProps) {
  const tabs = useTabs("Tab");
  const selected = tabs.value === value;
  /* Uncontrolled without `defaultValue` no tab is chosen yet; then every tab
     is a tab stop, or the list could not be reached from the keyboard. */
  const noneChosen = tabs.value === "";

  return (
    <button
      ref={ref}
      type="button"
      className={cx(styles.tab, className)}
      {...rest}
      /* After `rest`: the role, the ids that tie tab and panel together and
         the roving tab stop are the tab's own. The value goes into the id
         masked: `aria-controls` and `aria-labelledby` split at whitespace. */
      role="tab"
      id={`${tabs.idBase}-tab-${idPart(value)}`}
      aria-selected={selected}
      /* Only the chosen tab: the other panels are not in the document. */
      aria-controls={selected ? `${tabs.idBase}-panel-${idPart(value)}` : undefined}
      tabIndex={selected || noneChosen ? 0 : -1}
      /* Composed, not overridden by `rest`: a caller's `onClick` would take
         the switching away from the tab. It runs first and can prevent it. */
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) tabs.onChange(value);
      }}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* TabPanel                                                            */
/* ------------------------------------------------------------------ */

/** The props of `TabPanel`. */
export interface TabPanelProps extends HTMLAttributes<HTMLDivElement>, RefProp<HTMLDivElement> {
  /** The value of the tab this panel belongs to. Only the matching panel
      stands in the document – a hidden panel would keep focus, scroll
      position and live regions that nobody sees. */
  value: string;
}

/** The content of one tab. Only the panel whose `value` is chosen stands in
    the document. */
export function TabPanel({ ref, value, className, children, ...rest }: TabPanelProps) {
  const tabs = useTabs("TabPanel");
  if (tabs.value !== value) return null;

  return (
    <div
      ref={ref}
      tabIndex={0}
      className={cx(styles.panel, className)}
      {...rest}
      role="tabpanel"
      id={`${tabs.idBase}-panel-${idPart(value)}`}
      aria-labelledby={`${tabs.idBase}-tab-${idPart(value)}`}
    >
      {children}
    </div>
  );
}
