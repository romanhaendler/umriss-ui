import { Children, isValidElement, Suspense, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, KeyboardEvent, ReactNode } from "react";
import { announce, Button, Card, Drawer, GripGlyph, Heading, Menu, MenuItem, MenuSeparator, ModalBody, ModalHeader, Popover, Skeleton, Text, Tooltip, useFormats, useWording } from "@umriss-ui/core";
import { add, move, newId, remove, resize, setOptions } from "./edit";
import type { RefProp } from "@umriss-ui/core";
import type { Editor } from "./useDashboard";
import styles from "./Dashboard.module.css";
import { Failed } from "./Failed";
import { readView } from "./model";
import type { DashboardView, DashboardWidget, WidgetSize } from "./model";
import { pack, rowStep } from "./pack";
import type { Place } from "./pack";
import { shareOf } from "./share";
import { useDrag } from "./useDrag";
import { headingTypeOf, HeadingType, titleOf, WidgetType } from "./WidgetType";
import type { HeadingOptions, WidgetContent, WidgetFormProps, WidgetTypeProps } from "./WidgetType";

const cx = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(" ");

/** The grid never has more or fewer columns. */
const COLUMNS = 12;

/** The props of `Dashboard`. */
export interface DashboardProps extends HTMLAttributes<HTMLDivElement>, RefProp<HTMLDivElement> {
  /** The `WidgetType`s of this dashboard. */
  children?: ReactNode;
  /** The `name`s of the widget types the catalogue lists.
      @default every declared type */
  catalogue?: ReadonlyArray<string>;
  /** The level of the heading the heading widgets stand in - the one that fits the
      page's outline. A widget's title stands one level below it when the dashboard
      holds a heading widget, and at this level when not; never deeper than 6.
      @default 2 */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
}

/* The content is called inside its own component, so that a throw lands in its boundary. */
function Content({ render, ...content }: { render: AnyType["children"] } & WidgetContent<unknown>) {
  return render(content);
}

/* Likewise the form: its hooks are its own, not the dashboard's. */
function Form({ render, ...props }: { render: NonNullable<AnyType["form"]> } & WidgetFormProps<unknown>) {
  return render(props);
}

type AnyType = WidgetTypeProps<unknown>;

/* The custom properties that put a card, a heading or a placeholder at its place. */
const placeStyle = (place: Place, order: number) =>
  ({ "--_dashboard-column": place.column + 1, "--_dashboard-row": place.row + 1, "--_dashboard-columns": place.columns, "--_dashboard-rows": place.rows, "--_dashboard-order": order }) as CSSProperties;

const area = (span: { columns: number; rows: number }) => span.columns * span.rows;

/* A card's body, the scroll box of its content. While the content is taller or wider than the body
   (measured in the browser: nothing is known on the server), the body is a tab stop named by the
   card's title, so the keyboard reaches what the wheel reaches. The mode's `inert` takes the tab stop
   away and leaves the scroll position as it is. */
function Body({ title, editing, children }: { title: string; editing: boolean; children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const measure = () => setScrolls(el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth);
    const resize = new ResizeObserver(measure);
    /* The observer watches the body and the roots of its content; a replaced root is observed anew. */
    const watch = () => {
      resize.disconnect();
      resize.observe(el);
      for (const child of el.children) resize.observe(child);
      measure();
    };
    const mutation = new MutationObserver(watch);
    mutation.observe(el, { childList: true });
    watch();
    return () => {
      resize.disconnect();
      mutation.disconnect();
    };
  }, []);
  const tabStop = scrolls && !editing;
  return (
    <div ref={body} className={styles.body} data-widget-body="" inert={editing} {...(tabStop ? { role: "group", tabIndex: 0, "aria-label": title } : {})}>
      {children}
    </div>
  );
}

/* A widget's head. Where the title would get fewer than eight characters, the labels of the
   editing mode give way, one step of `data-fit` at a time: the size's word, then "Locked" becomes
   its glyph, then the title's floor. A title its box still cuts is named in full by a tooltip.
   Measured after every render and on a resize, so that the first long press finds it, and again on
   pointer and focus, as a reader's text spacing changes no box. */
function CardHead({ title, ref, ...head }: HTMLAttributes<HTMLDivElement> & RefProp<HTMLDivElement> & { title: string }) {
  const [cut, setCut] = useState(false);
  const own = useRef<HTMLDivElement | null>(null);
  const measure = useCallback(() => {
    const box = own.current!;
    const heading = box.querySelector<HTMLElement>(`.${styles.title}`)!;
    const text = document.createRange();
    text.selectNodeContents(heading);
    heading.style.setProperty("--_dashboard-title", `${Math.ceil(text.getBoundingClientRect?.().width ?? 0)}px`);
    for (const step of ["0", "1", "2", "3"]) {
      box.dataset.fit = step;
      if (box.scrollWidth <= box.clientWidth) break;
    }
    setCut(heading.scrollWidth > heading.clientWidth);
  }, []);
  useLayoutEffect(measure);
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const resize = new ResizeObserver(measure);
    resize.observe(own.current!);
    return () => resize.disconnect();
  }, [measure]);
  return (
    <Tooltip content={cut ? title : null}>
      <div
        {...head}
        ref={(el) => {
          own.current = el;
          ref?.(el);
        }}
        onPointerEnter={measure}
        onFocus={measure}
      />
    </Tooltip>
  );
}

/* The padlock that stands for "Locked" where the word has no room. */
function Locked({ word }: { word: string }) {
  return (
    <>
      <span className={cx(styles.size, styles.lockWord)}>{word}</span>
      <Tooltip content={word}>
        <span className={styles.lockGlyph} role="img" aria-label={word}>
          <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1.75 4.5h6.5v4h-6.5zM3.25 4.5V3a1.75 1.75 0 0 1 3.5 0v1.5" />
          </svg>
        </span>
      </Tooltip>
    </>
  );
}

/* A second click of a double-click: "Done" stands where "Edit" was, and the other way round. */
const again = (event: { detail: number }) => event.detail > 1;

/* Keeps the element of an id in a map for as long as it stands. */
const track = (map: Map<string, HTMLElement>, id: string) => (el: HTMLElement | null) => {
  if (el) map.set(id, el);
  else map.delete(id);
};

/** The Dashboard of `useDashboard`, drawing a view. */
export function DashboardOf({ view: given, editor, className, children, catalogue, headingLevel = 2, ...rest }: DashboardProps & { view: DashboardView; editor: Editor }) {
  const wording = useWording();
  const formats = useFormats();
  const builtin = useMemo(() => headingTypeOf(wording), [wording]);
  const types = new Map<string, AnyType>();
  for (const child of Children.toArray(children)) {
    if (isValidElement<AnyType>(child) && child.type === WidgetType) types.set(child.props.name, child.props);
    else if (isValidElement(child) && child.type === HeadingType) types.set(builtin.name, builtin as AnyType);
  }
  const { register } = editor;
  useEffect(() => register(types));
  const view = readView(given, types);
  const shown = view.widgets.flatMap((widget) => {
    const type = types.get(widget.type);
    const span = type?.sizes[widget.size];
    return type && span ? [{ widget, type, span }] : [];
  });

  /* A title is one level below the heading widgets when the drawn view holds one, and no deeper than 6. */
  const titleLevel = Math.min(6, headingLevel + (shown.some(({ type }) => type === builtin) ? 1 : 0)) as 2 | 3 | 4 | 5 | 6;
  const Title = `h${titleLevel}` as const;

  const grid = useRef<HTMLDivElement>(null);
  const [cards] = useState(() => new Map<string, HTMLElement>());
  const [heads] = useState(() => new Map<string, HTMLElement>());
  const [triggers] = useState(() => new Map<string, HTMLElement>());
  const addButton = useRef<HTMLButtonElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const redoButton = useRef<HTMLButtonElement>(null);

  const { editing } = editor;
  const total = view.widgets.length;
  /* Widgets of one title are told apart by their place: a name is what a menu, a figure landmark and a tab stop are found by. */
  const titles = shown.map(({ widget, type }) => titleOf(type, widget.options));
  const hint = useId();
  const nameOf = (title: string, at: number) => (titles.filter((one) => one === title).length > 1 ? wording.dashboardHead(title, at + 1, total, { place: formats.count(at + 1), of: formats.count(total) }) : title);
  /* The widget to bring into view after the next commit: added, or moved by key or menu. */
  const [revealed] = useState(() => new Set<string>());
  const moveTo = (id: string, title: string, to: number) => {
    const from = view.widgets.findIndex((widget) => widget.id === id);
    const target = Math.max(0, Math.min(total - 1, to));
    if (from === target) return;
    revealed.add(id);
    editor.step(move(id, target));
    announce(wording.dashboardMoved(title, from + 1, target + 1, total, { from: formats.count(from + 1), to: formats.count(target + 1), of: formats.count(total) }));
  };

  const { drag, placeholder, handlers } = useDrag({
    grid,
    cards,
    shown: shown.map(({ widget, type, span }) => ({ id: widget.id, span, title: titleOf(type, widget.options) })),
    drop: (id, onto) => {
      const one = shown.find((s) => s.widget.id === id)!;
      moveTo(id, titleOf(one.type, one.widget.options), view.widgets.findIndex((widget) => widget.id === onto));
      /* A dropped widget stands where the pointer is. */
      revealed.clear();
    },
    cancelled: (title) => announce(wording.dashboardDragCancelled(title)),
    active: editing,
  });

  const held = drag ? shown.findIndex((one) => one.widget.id === drag.id) : -1;
  const sequence = shown.map((_, i) => i);
  if (held >= 0) sequence.splice(drag!.target, 0, ...sequence.splice(held, 1));
  const packed = pack(sequence.map((i) => shown[i]!.span), COLUMNS);
  const places = shown.map((_, i) => packed[sequence.indexOf(i)]!);

  const [optionsFor, setOptionsFor] = useState<string | null>(null);
  const anchor = useRef<HTMLElement | null>(null);
  /* One per opening of a form: what is typed into the heading's field is one step of it. */
  const [headingMergeKey, setHeadingMergeKey] = useState({});
  useEffect(() => {
    for (const id of revealed) cards.get(id)?.scrollIntoView?.({ block: "nearest" });
    revealed.clear();
  });
  /* After a removal the focus goes on to a head that stands (null: the bar's button). */
  const focusAfter = useRef<string | null | false>(false);
  useEffect(() => {
    if (focusAfter.current === false) return;
    (focusAfter.current === null ? addButton.current : heads.get(focusAfter.current))?.focus();
    focusAfter.current = false;
  });

  /* A bar button that is pressed is replaced or disabled by what it does; the focus goes on to the one that stands in its place
     (the bar's "Add widget" in the mode, "Edit" outside it). */
  const successor = useRef<"add" | "edit" | "undo" | "redo" | null>(null);
  useEffect(() => {
    const next = successor.current;
    successor.current = null;
    /* Undo and Redo keep the focus until the step taken was the last; then the other of the two has it. */
    const to = {
      add: addButton.current,
      edit: editButton.current,
      undo: redoButton.current?.disabled ? undoButton.current : null,
      redo: undoButton.current?.disabled ? redoButton.current : null,
    };
    if (next) to[next]?.focus();
    /* No "Edit" where the permission went during the draft: the widgets have it. */
    if (next === "edit" && !editButton.current && grid.current) {
      grid.current.tabIndex = -1;
      grid.current.focus({ preventScroll: true });
    }
  });

  const listed = [...types.values()].filter((type) => !catalogue || catalogue.includes(type.name));
  const addType = (type: AnyType) => {
    const widget = { id: newId(view, type.name), type: type.name, size: type.start, options: type.defaultOptions };
    revealed.add(widget.id);
    editor.step(add(widget));
    announce(wording.dashboardAdded(titleOf(type, widget.options), total + 1, total + 1, { place: formats.count(total + 1), of: formats.count(total + 1) }));
  };
  const optionsType = optionsFor ? types.get(view.widgets.find((widget) => widget.id === optionsFor)?.type ?? "") : undefined;
  const optionsWidget = view.widgets.find((widget) => widget.id === optionsFor);
  /* A form goes with the mode and with its widget, however either went. */
  if (optionsFor && (!editing || !optionsWidget)) setOptionsFor(null);

  /* The head of a widget in the editing mode: a tab stop, the grip of a drag, the arrow keys' target. */
  const headOf = (widget: DashboardWidget, title: string, i: number, at: number, locked: boolean): HTMLAttributes<HTMLDivElement> & { ref?: (el: HTMLDivElement | null) => void } =>
    editing
      ? {
          ref: track(heads, widget.id),
          className: cx(styles.head, styles.editingHead),
          ...handlers(widget.id, i),
          role: "group",
          tabIndex: 0,
          "aria-label": (locked ? wording.dashboardHeadLocked : wording.dashboardHead)(title, at + 1, total, { place: formats.count(at + 1), of: formats.count(total) }),
          "aria-describedby": hint,
          onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
            /* With a modifier the key is the browser's: Alt+ArrowLeft goes back. */
            if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
            const rows = { ArrowUp: -1, ArrowDown: 1 }[event.key] as -1 | 1 | undefined;
            const to = rows
              ? view.widgets.findIndex((one) => one.id === shown[rowStep(shown.map((s) => s.span), COLUMNS, i, rows)]?.widget.id)
              : { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: total - 1 }[event.key];
            if (to === undefined) return;
            event.preventDefault();
            moveTo(widget.id, title, to);
          },
        }
      : { className: styles.head };

  /* The menu of a widget's head: the moves, the sizes, the options, remove. */
  const menuOf = (widget: DashboardWidget, type: AnyType, title: string, i: number, at: number, locked: boolean) => {
    const sizes = Object.entries(type.sizes).sort(([, a], [, b]) => area(a) - area(b));
    return (
      <Menu
        align="end"
        trigger={
          <Button ref={track(triggers, widget.id)} size="sm" variant="ghost" aria-label={wording.dashboardMenu(nameOf(title, at))}>
            <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
              <path d="M1.5 5h.01M5 5h.01M8.5 5h.01" />
            </svg>
          </Button>
        }
      >
        <MenuItem disabled>{wording.dashboardPlace(at + 1, total, { place: formats.count(at + 1), of: formats.count(total) })}</MenuItem>
        <MenuItem disabled={at === 0} onSelect={() => moveTo(widget.id, title, 0)}>{wording.dashboardMoveStart}</MenuItem>
        <MenuItem disabled={at === 0} onSelect={() => moveTo(widget.id, title, at - 1)}>{wording.dashboardMoveEarlier}</MenuItem>
        <MenuItem disabled={at === total - 1} onSelect={() => moveTo(widget.id, title, at + 1)}>{wording.dashboardMoveLater}</MenuItem>
        <MenuItem disabled={at === total - 1} onSelect={() => moveTo(widget.id, title, total - 1)}>{wording.dashboardMoveEnd}</MenuItem>
        {locked && (
          <>
            <MenuSeparator />
            <MenuItem disabled>{wording.dashboardLockedLine}</MenuItem>
          </>
        )}
        {!locked && sizes.length > 1 && (
          <>
            <MenuSeparator />
            {sizes.map(([name, span]) => (
              <MenuItem
                key={name}
                role="menuitemradio"
                aria-checked={name === widget.size}
                onSelect={() => {
                  editor.step(resize(widget.id, name as WidgetSize));
                  announce(wording.dashboardResized(title, wording.dashboardSizes[name as WidgetSize]));
                }}
              >
                <span aria-hidden="true" style={{ display: "inline-block", width: "1.25em" }}>{name === widget.size ? "✓" : ""}</span>
                {wording.dashboardSizeEntry(wording.dashboardSizes[name as WidgetSize], shareOf(span))}
              </MenuItem>
            ))}
          </>
        )}
        {!locked && type.form && (
          <>
            <MenuSeparator />
            <MenuItem
              onSelect={() => {
                anchor.current = triggers.get(widget.id) ?? null;
                setHeadingMergeKey({});
                setOptionsFor(widget.id);
              }}
            >
              {wording.dashboardOptions}
            </MenuItem>
          </>
        )}
        {!locked && <MenuSeparator />}
        {!locked && <MenuItem
          tone="danger"
          onSelect={() => {
            focusAfter.current = (shown[i + 1] ?? shown[i - 1])?.widget.id ?? null;
            editor.step(remove(widget.id));
            announce(wording.dashboardRemoved(title));
          }}
        >
          {wording.dashboardRemove}
        </MenuItem>}
      </Menu>
    );
  };

  return (
    <div
      role="group"
      className={cx(styles.root, className)}
      data-editing={editing || undefined}
      {...rest}
      onKeyDown={(event) => {
        rest.onKeyDown?.(event);
        /* Escape ends an untouched draft. It is first the business of a drag, the catalogue, a form
           or a menu - a surface inside the dashboard, never a dialog the dashboard stands in. A draft
           with changes, or with steps to redo, stays: only "Cancel" throws it away, and the key is
           kept from such a dialog, which would take the draft with it. */
        if (event.key !== "Escape" || event.defaultPrevented || !editing || drag || editor.catalogue || optionsFor) return;
        const surface = (event.target as Element).closest('dialog, [role="menu"], [role="dialog"]');
        if (surface && !surface.contains(event.currentTarget)) return;
        event.preventDefault();
        if (editor.canUndo || editor.canRedo) return;
        successor.current = "edit";
        editor.cancel();
      }}
    >
      {/* A draft whose permission went keeps the bar: it is the way out. */}
      {(editor.allowed || editing) && (
        <div className={styles.bar}>
          {editing ? (
            <>
              <span className={styles.mode}>{wording.dashboardEditing}</span>
              <Button ref={undoButton} size="sm" disabled={!editor.canUndo} onClick={() => { successor.current = "redo"; editor.undo(); }}>{wording.dashboardUndo}</Button>
              <Button ref={redoButton} size="sm" disabled={!editor.canRedo} onClick={() => { successor.current = "undo"; editor.redo(); }}>{wording.dashboardRedo}</Button>
              <Button size="sm" disabled={!editor.canReset} onClick={() => { successor.current = "add"; editor.reset(); }}>{wording.dashboardReset}</Button>
              <Button ref={addButton} size="sm" onClick={() => editor.setCatalogue(true)}>{wording.dashboardAddWidget}</Button>
              <Button size="sm" onClick={(event) => { if (again(event)) return; successor.current = "edit"; editor.cancel(); }}>{wording.dashboardCancel}</Button>
              <Button size="sm" variant="primary" onClick={(event) => { if (again(event)) return; successor.current = "edit"; editor.done(); }}>{wording.dashboardDone}</Button>
            </>
          ) : (
            <Button ref={editButton} size="sm" onClick={(event) => { if (again(event)) return; successor.current = "add"; editor.edit(); }}>{wording.dashboardEdit}</Button>
          )}
        </div>
      )}
      {editing && <span id={hint} hidden>{wording.dashboardHeadHint}</span>}
      {total === 0 && <Text className={styles.empty}>{editing ? wording.dashboardEmptyEditing : wording.dashboardEmpty}</Text>}
      <div className={styles.grid} ref={grid}>
        {shown.map(({ widget, type }, i) => {
          const style = placeStyle(places[i]!, sequence.indexOf(i));
          const title = titleOf(type, widget.options);
          const at = view.widgets.findIndex((one) => one.id === widget.id);
          const locked = widget.locked === true;
          const head = headOf(widget, title, i, at, locked);
          const menu = editing && menuOf(widget, type, title, i, at, locked);
          if (type === builtin) {
            return (
              <div key={widget.id} ref={track(cards, widget.id)} className={cx(styles.item, styles.headingRow)} style={style} data-widget={widget.id} data-editing={editing || undefined} data-dragging={drag?.id === widget.id || undefined}>
                <div {...head} className={cx(head.className, styles.headingHead)}>
                  {editing && <GripGlyph className={styles.grip} />}
                  <Heading level={headingLevel} size="lg" className={styles.heading}>{(widget.options as HeadingOptions).text}</Heading>
                  {editing && locked && <span className={styles.size}>{wording.dashboardLocked}</span>}
                  {menu}
                </div>
              </div>
            );
          }
          return (
            <Card key={widget.id} ref={track(cards, widget.id)} className={styles.item} style={style} data-widget={widget.id} data-editing={editing || undefined} data-dragging={drag?.id === widget.id || undefined} aria-label={nameOf(title, at)}>
              <CardHead title={title} {...head}>
                {editing && <GripGlyph className={styles.grip} />}
                <Title className={styles.title}>{title}</Title>
                {editing && <span className={styles.size}>{wording.dashboardSizes[widget.size]}</span>}
                {editing && locked && <Locked word={wording.dashboardLocked} />}
                {menu}
              </CardHead>
              <Body title={nameOf(title, at)} editing={editing}><Failed size={widget.size} options={widget.options} fallback={<Text tone="secondary">{wording.dashboardFailed}</Text>}><Suspense fallback={<Skeleton width="100%" height="100%" />}><Content render={type.children} size={widget.size} options={widget.options} /></Suspense></Failed></Body>
            </Card>
          );
        })}
        {held >= 0 && <div ref={placeholder} aria-hidden="true" data-placeholder className={cx(styles.item, styles.placeholder)} style={placeStyle(places[held]!, drag!.target)} />}
      </div>
      <Drawer open={editor.catalogue} onClose={() => editor.setCatalogue(false)}>
        <ModalHeader title={wording.dashboardCatalogue} description={wording.dashboardCatalogueSentence} />
        <ModalBody>
          <ul className={styles.catalogue}>
            {listed.map((type) => {
              const span = type.sizes[type.start]!;
              return (
                <li key={type.name} className={styles.entry}>
                  <div className={styles.footprint} role="img" aria-label={wording.dashboardFootprint(span.columns, span.rows)}>
                    <span style={{ width: `${(span.columns / COLUMNS) * 100}%`, height: `${Math.min(1, span.rows / 4) * 100}%` }} />
                  </div>
                  <div className={styles.entryText}>
                    <Text as="strong" weight="semibold">{type.label}</Text>
                    <Text as="span" size="sm" tone="secondary">{type.sentence}</Text>
                  </div>
                  <Button size="sm" aria-label={wording.dashboardAddType(type.label)} onClick={() => addType(type)}>{wording.dashboardAdd}</Button>
                </li>
              );
            })}
          </ul>
        </ModalBody>
      </Drawer>
      {editing && optionsType?.form && optionsWidget && (
        <Popover open anchorRef={anchor} align="end" onOpenChange={() => setOptionsFor(null)} role="dialog" aria-label={wording.dashboardOptions}>
          <div className={styles.options}>
            <Form
              key={optionsWidget.id}
              render={optionsType.form}
              options={optionsWidget.options}
              change={(options) => {
                /* An application's own form keeps what `change` promises: one step a call. */
                editor.step(setOptions(optionsWidget.id, options), optionsType === builtin ? headingMergeKey : undefined);
                announce(wording.dashboardOptionsChanged(titleOf(optionsType, options)));
              }}
            />
          </div>
        </Popover>
      )}
    </div>
  );
}
