import { useShapeWarning, areOptions, NONE } from "../../lib/useShapeWarning";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { HTMLAttributes, KeyboardEvent as ReactKeyboardEvent } from "react";
import { chorded } from "../../lib/chorded";
import { cx } from "../../lib/cx";
import { useFormField } from "../FormField";
import { useFieldValue, withoutFieldProps } from "../../lib/useFieldValue";
import { FormPost, posted, type FormPostProps } from "../../lib/FormPost";
import { filterOptions, nextIndex, startIndex } from "../../lib/options";
import { Listbox, optionId, WINDOW_ABOVE } from "../../lib/listbox";
import { mergeRefs } from "../../lib/mergeRefs";
import type { RefProp } from "../../lib/refProp";
import styles from "./Combobox.module.css";
import { useControlSize } from "../../lib/controlSize";
import { extentStyle } from "../../lib/extent";
import { useFormats, useWording } from "../../lib/language";
import { AngleGlyph, CrossGlyph } from "../../lib/glyphs";
import { announce, silence } from "../../lib/announce";
import { foldedText } from "../../lib/search";

/** One possibility of a `Combobox`: the value it stands for and the label it
    is found by. */
export interface ComboboxOption<T extends string | number = string> {
  /** What comes back when this row is chosen. */
  value: T;
  /** What stands there - and what is filtered on. Text and not a node: what
      cannot be searched is something nobody finds in a combobox. */
  label: string;
  /** Shows the row but does not let it be chosen. */
  disabled?: boolean;
}

/** The props of `Combobox`. */
export interface ComboboxProps<T extends string | number = string>
  extends Omit<HTMLAttributes<HTMLInputElement>, "onChange" | "defaultValue">, RefProp<HTMLInputElement>, FormPostProps<T> {
  /** The possibilities, in their natural order. Filtered while typing; never
      reordered. */
  options: readonly ComboboxOption<T>[];
  /** The chosen value; `null` and `undefined` mean none. With it the field is
      controlled; without it the field keeps the value itself, from `defaultValue`. */
  value?: T | null;
  /** Uncontrolled: the value to start at.
      @default null */
  defaultValue?: T | null;
  /** Runs on choosing and on clearing (`null`). Not while typing: what is
      typed is a search term and not yet a value. */
  onValueChange?: (value: T | null) => void;
  /** What stands in the empty field. */
  placeholder?: string;
  /** `sm` for a toolbar and dense forms, `md` otherwise.
      @default the size of a `ControlSizeProvider` around it, else `"md"` */
  size?: "sm" | "md";
  /** The width in characters - room for the typed text and the chosen
      option; the field adds its own padding, chevron and cross. Given, the
      field is that wide wherever it stands, and never wider than its place.
      Without it the field fills its place, and is 20 characters wide where the
      place asks - in a toolbar or a row. The panel is never narrower than the
      field. */
  chars?: number;
  /** Locks field and panel. */
  disabled?: boolean;
  /** Shows the choice and lets nothing change it: no panel, no typing, no cross, no chevron. */
  readOnly?: boolean;
  /** Marks the field as invalid. `FormField` sets it itself as soon as it
      carries an `error` - by hand only necessary without `FormField`. */
  invalid?: boolean;
  /** Text shown for a list without rows. Without it the wording says which: nothing found,
      or no options at all. */
  emptyText?: string;
  /** Shows a cross on selection or input that clears field and selection. */
  clearable?: boolean;
  /** Runs on every change of the typed text - the clearing cross's too, with
      `""` - and not on opening or closing. For an application that fetches the
      matches itself: debounce and cancelling stale requests are yours. */
  onSearch?: (text: string) => void;
  /** With `false` the field filters nothing: `options` are shown as given, in
      their order - the server's ranking. The active option returns to the first
      when they change while the panel is open.
      @default true */
  filter?: boolean;
  /** Results are on their way: the list shows the wording's "Loading" line
      where it would show the empty text, below any `options` given, and is
      `aria-busy`. */
  loading?: boolean;
  /** For string values: typed text that fits no option's label is offered as a
      last row, `Add “text”`, and Enter or a click makes it the value - reported
      through `onValueChange` like a choice. The field then shows the text
      itself, and the form posts it.
      @default false */
  creatable?: boolean;
  /** With `creatable`: runs when the typed text was taken as the value, so the
      application can add it to `options`. */
  onCreate?: (text: string) => void;
}

/** A searchable select field (the combobox pattern with a listbox panel).
    The label of the chosen `value` is kept from the last `options` that held
    it, so a search that replaces the options does not empty the field - an
    initial `value` must stand among the first `options`. */
export function Combobox<T extends string | number = string>(props: ComboboxProps<T>) {
  const {
    ref,
    options: optionsGiven,
    placeholder,
    size: ownSize,
    chars,
    disabled = false,
    readOnly = false,
    invalid,
    emptyText,
    clearable = false,
    onSearch,
    filter = true,
    loading = false,
    creatable = false,
    onCreate,
    className,
    style,
    id,
    onKeyDown,
    onClick,
    onBlur,
    onFocus,
    name,
    formValue,
    ...fieldRest
  } = props;
  // The field's own props are read from `props` by `useFieldValue`; none of them reaches the element.
  const rest = withoutFieldProps(fieldRest);
  const [value, onChange, , formRef] = useFieldValue<T | null>("Combobox", props, null);
  const optionsOk = areOptions(optionsGiven);
  const options = optionsOk ? optionsGiven : NONE;
  useShapeWarning("Combobox", "options", !optionsOk, "an array of { value, label } objects, not strings");
  const size = useControlSize(ownSize);
  const field = useFormField();
  const wording = useWording();
  const formats = useFormats();
  const placeholderText = placeholder ?? wording.comboboxPlaceholder;
  // A caller's own text stands for every empty list.
  const emptyFor = (text: string) => emptyText ?? (text === "" && options.length === 0 ? wording.noOptions : wording.noMatches);
  const isInvalid = invalid ?? field?.invalid ?? false;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  // Disabled with its panel open: forgotten, or the panel would come back with the field.
  if (open && (disabled || readOnly)) {
    setOpen(false);
    setQuery(null);
  }
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLSpanElement>(null);
  const listboxId = useId();

  const selected = useMemo(() => options.find((option) => option.value === value) ?? null, [options, value]);

  const filtered = useMemo(() => (filter ? filterOptions(options, query ?? "") : options), [options, query, filter]);

  // The label of the chosen value survives options that no longer hold it.
  const [kept, setKept] = useState<{ value: T; label: string } | null>(null);
  if (selected && (kept?.value !== selected.value || kept.label !== selected.label)) {
    setKept({ value: selected.value, label: selected.label });
  }
  // A created value stands in no option: the text is its label.
  const chosenLabel =
    selected?.label ?? (value != null && kept?.value === value ? kept.label : creatable && value != null ? String(value) : "");

  /* The row that takes the typed text as the value: only for text that is no
     option's label as it stands. */
  const typed = (query ?? "").trim();
  const adding =
    creatable && typed !== "" && !options.some((option) => foldedText(option.label) === foldedText(typed)) ? typed : null;
  const rowCount = filtered.length + (adding === null ? 0 : 1);
  /* The rows as they stood at the last keystroke. Still the same while results are on their way,
     they are the last search's: none of them is the active one. */
  const [asked, setAsked] = useState<readonly ComboboxOption<T>[] | null>(null);
  const stale =
    loading && asked !== null && asked.length === options.length && asked.every((option, i) => option.value === options[i]!.value);
  const active = stale || activeIndex >= rowCount ? -1 : activeIndex;
  const addLabel = adding === null ? "" : wording.createOption(adding);

  /* What VoiceOver does not read of an active descendant - how many options
     stand, and an option's state - the field says itself. The count on every
     opening, the pointer's too; the option moved onto only for the keys. */
  const sayCount = (count: number, text = query ?? "") =>
    announce(count === 0 ? emptyFor(text) : wording.optionCount(count, formats.count(count)), inputRef.current);

  // The count of the rows the text would show, the Add row too.
  const countFor = (text: string) => {
    const found = filter ? filterOptions(options, text).length : options.length;
    const clean = text.trim();
    const add =
      creatable && clean !== "" && !options.some((option) => foldedText(option.label) === foldedText(clean));
    return found + (add ? 1 : 0);
  };

  const openPanel = (quiet = false) => {
    if (readOnly) return;
    setActiveIndex(startIndex(filtered, value));
    setOpen(true);
    if (!quiet) sayCount(filtered.length);
  };

  /* Options the application hands over: the count is theirs to announce (not
     the keystroke's), and the cursor starts again at the first. The count
     waits while results are on their way. */
  const seen = useRef({ options, loading });
  useEffect(() => {
    const before = seen.current;
    seen.current = { options, loading };
    const arrived = before.loading && !loading;
    if (filter || !open || (before.options === options && !arrived)) return;
    setActiveIndex(0);
    if (!loading) sayCount(options.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the options and loading are triggers
  }, [options, loading]);

  const closePanel = () => {
    // A count still waiting would be spoken after the choice or the Escape.
    silence();
    setOpen(false);
    setQuery(null);
  };

  const choose = (option: ComboboxOption<T>) => {
    if (option.disabled) return;
    onChange(option.value);
    closePanel();
    inputRef.current?.focus();
  };

  const create = (text: string) => {
    onChange(text as T);
    onCreate?.(text);
    announce(wording.optionAdded(text), inputRef.current);
    closePanel();
    inputRef.current?.focus();
  };

  const chooseRow = (index: number) => {
    const option = filtered[index];
    if (option) choose(option);
    else if (adding !== null) create(adding);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    // An input method's own keys (Enter ends the composition) are not ours.
    if (event.nativeEvent.isComposing || event.defaultPrevented) return;
    /* The chosen label is selected, so that the first character typed
       replaces it and does not join it; a click may have moved the caret. */
    if (query === null && event.key.length === 1 && !chorded(event)) {
      event.currentTarget.select();
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openPanel();
        return;
      }
      const index = nextIndex(activeIndex, rowCount, event.key === "ArrowDown" ? 1 : -1);
      setActiveIndex(index);
      const next = filtered[index];
      if (next !== undefined) {
        announce(
          wording.optionActive(next.label, { selected: next.value === value, disabled: next.disabled }),
          inputRef.current,
        );
      } else if (adding !== null) announce(addLabel, inputRef.current);
      return;
    }
    /* Home and End are the caret's in a short list; in a windowed one the
       list is too long to walk, so they move its cursor to the ends. */
    if ((event.key === "Home" || event.key === "End") && open && filtered.length > WINDOW_ABOVE) {
      event.preventDefault();
      const index = event.key === "Home" ? 0 : filtered.length - 1;
      setActiveIndex(index);
      const next = filtered[index]!;
      announce(
        wording.optionActive(next.label, { selected: next.value === value, disabled: next.disabled }),
        inputRef.current,
      );
      return;
    }
    if (event.key === "Enter") {
      if (!open) return;
      if (active >= 0) {
        event.preventDefault();
        chooseRow(active);
        return;
      }
      /* The browser's `required` looks at the text, the form posts the value: text that names
         no row must not get a required field past it. */
      const unmet = !!query && !!(rest as { required?: boolean }).required;
      if (stale || unmet) event.preventDefault();
      if (unmet && !stale) closePanel();
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closePanel();
    }
  };

  const display = query ?? chosenLabel;

  return (
    <>
      {/* The class and the style dress the wrapper; the ref and the rest
          belong to the input, the control that takes the focus (principle 1). */}
      <div
        className={cx(
          styles.wrapper,
          size === "sm" && styles.wrapperSm,
          clearable && styles.wrapperClearable,
          className,
        )}
        /* The width in characters, and the caller's own style over it. */
        style={{ ...extentStyle(chars), ...style }}
      >
        <input
          autoComplete="off"
          enterKeyHint="done"
          {...rest}
          readOnly={readOnly}
          ref={mergeRefs(ref, inputRef, formRef)}
          type="text"
          role="combobox"
          id={id ?? field?.id}
          disabled={disabled}
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? optionId(listboxId, active) : undefined}
          aria-describedby={rest["aria-describedby"] ?? field?.describedBy}
          aria-required={field?.required || undefined}
          aria-invalid={isInvalid || undefined}
          placeholder={placeholderText}
          value={display}
          className={cx(styles.input, size === "sm" && styles.sm, clearable && styles.inputClearable, isInvalid && styles.invalid)}
          onChange={(event) => {
            setQuery(event.target.value);
            setAsked(options);
            // Text erased in a clearable field is the choice erased, as the cross does it; leaving would otherwise bring the old choice back.
            if (clearable && event.target.value === "" && value !== null) onChange(null);
            onSearch?.(event.target.value);
            if (!open) openPanel(!filter);
            // After the opening, which puts the cursor on the chosen row of the old list.
            setActiveIndex(0);
            // After the opening's count, which is the old query's: the later wins.
            if (filter || creatable) sayCount(countFor(event.target.value), event.target.value);
          }}
          onFocus={(event) => {
            onFocus?.(event);
            if (query === null) event.currentTarget.select();
          }}
          onClick={(event) => {
            onClick?.(event);
            // The press that focused the field put the caret down after the focus selected.
            if (query === null) event.currentTarget.select();
            if (!open) openPanel();
          }}
          onKeyDown={handleKeyDown}
          onBlur={(event) => {
            onBlur?.(event);
            // A label typed in full is a choice made: leaving takes it, and case and accents aside where only one is meant.
            const named = foldedText(typed);
            const alike = named ? options.filter((option) => !option.disabled && foldedText(option.label) === named) : [];
            // The chosen label stands: another option of the same name is not what the field showed.
            const match =
              typed === chosenLabel
                ? undefined
                : (alike.find((option) => option.label === typed) ?? (alike.length === 1 && named !== foldedText(chosenLabel) ? alike[0] : undefined));
            if (match && !readOnly && match.value !== value) onChange(match.value);
            closePanel();
          }}
        />
        {/* The value is posted, not the label the input shows. */}
        <FormPost entries={[[name, posted(value, String, formValue)]]} disabled={disabled} form={props.form} />
        {clearable && !disabled && !readOnly && (value !== null || (query ?? "") !== "") && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={wording.clearSelection}
            className={styles.clear}
            onMouseDown={(event) => event.preventDefault() /* focus stays in the field */}
            onClick={() => {
              onChange(null);
              setQuery(null);
              onSearch?.("");
              inputRef.current?.focus();
            }}
          >
            <CrossGlyph />
          </button>
        )}
        {/* The chevron is the pointer's handle on the panel; the keys have
            the arrows. Not a button: it is never a tab stop of its own. */}
        <span
          ref={toggleRef}
          className={styles.toggle}
          aria-hidden="true"
          onMouseDown={(event) => event.preventDefault() /* focus stays in the field */}
          onClick={() => {
            if (disabled || readOnly) return;
            if (open) {
              closePanel();
            } else {
              inputRef.current?.focus();
              openPanel();
            }
          }}
        >
          <AngleGlyph className={styles.chevron} />
        </span>
      </div>
      <Listbox
        open={open}
        onClose={closePanel}
        anchorRef={inputRef}
        insideRefs={[toggleRef]}
        id={listboxId}
        ariaLabel={placeholderText}
        items={[
          ...filtered.map((option) => ({ ...option, selected: option.value === value })),
          ...(adding === null ? [] : [{ label: addLabel }]),
        ]}
        activeIndex={active}
        onActivate={setActiveIndex}
        onChoose={chooseRow}
        emptyText={emptyFor(query ?? "")}
        busyText={loading ? wording.loading : undefined}
      />
    </>
  );
}
