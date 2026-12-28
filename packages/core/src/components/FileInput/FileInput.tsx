import { useEffect, useRef, useState } from "react";
import { activeIn } from "../../lib/activeIn";
import type { DragEvent, InputHTMLAttributes } from "react";
import { announce } from "../../lib/announce";
import { cx } from "../../lib/cx";
import { CrossGlyph } from "../../lib/glyphs";
import { useFormats, useWording } from "../../lib/language";
import type { Formats } from "../../lib/language";
import { useFormField } from "../FormField";
import { useFieldValue, useFormReset, withoutFieldProps } from "../../lib/useFieldValue";
import { mergeRefs } from "../../lib/mergeRefs";
import { accepts } from "./accept";
import type { RefProp } from "../../lib/refProp";
import styles from "./FileInput.module.css";

/** The props of `FileInput`: a native file input's attributes, with the files
    as the value. */
export interface FileInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "onChange" | "size" | "readOnly">, RefProp<HTMLInputElement> {
  /** Controlled: the chosen files; `undefined` reads as none. Uncontrolled,
      the input keeps its own, from `defaultValue`. */
  value?: readonly File[];
  /** Uncontrolled: the files to start with.
      @default [] */
  defaultValue?: readonly File[];
  /** Reports the files after a choice, a drop or a removal - only those
      `accept` takes, added to the files already there with `multiple`, else
      the one file that replaces the old. The same file (name, size, date)
      stands once. */
  onValueChange?: (files: File[]) => void;
  /** Marks the input as invalid. `FormField` sets it itself as soon as it
      carries an `error` - by hand only necessary without `FormField`. */
  invalid?: boolean;
}

const NO_FILES: readonly File[] = [];

/** What makes two choices the same file. */
const identity = (file: File) => `${file.name}\0${file.size}\0${file.lastModified}`;

/** A size as a reader says it: kilobytes up to a megabyte, then megabytes
    with one decimal; never "0 kB" for a file that has content. */
const sizeOf = (bytes: number, formats: Formats) =>
  bytes < 1_000_000
    ? `${formats.number(Math.max(bytes > 0 ? 1 : 0, Math.round(bytes / 1000)), 0)} kB`
    : `${formats.number(bytes / 1_000_000, 1)} MB`;

/* The native file input (`type="file"`) behind a key, inside a zone that
   takes a drop. The input lies over the key, transparent: a click on the
   key is a click on the input, and Space, Enter, a label, a form's `name` and
   `register()` come from the platform. A drop does not pass the platform's
   picker, so `accept` and `multiple` are applied to it here; what survives
   is written back into the input where the browser allows it, so a form
   sends what the list shows. Nothing is uploaded - that is the application's.

   The construction of the other native fields: the class on the zone, ref
   and rest on the input. */
/** A file field with a drop zone: choose or drop files, and remove them from
    the list again. Nothing is uploaded - that is the application's. */
export function FileInput(props: FileInputProps) {
  const {
    ref,
    invalid,
    accept,
    multiple = false,
    disabled = false,
    className,
    style,
    id,
    ...fieldRest
  } = props;
  // The field's own props are read from `props` by `useFieldValue`; none of them reaches the element.
  const rest = withoutFieldProps(fieldRest);
  const [files, commit] = useFieldValue<File[], readonly File[]>("FileInput", props, NO_FILES);
  const wording = useWording();
  const formats = useFormats();
  const field = useFormField();
  const input = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const zone = useRef<HTMLDivElement>(null);
  // The removal whose focus still has to find a place: the row's index and how many there were.
  const removed = useRef<{ index: number; count: number } | null>(null);
  const isInvalid = invalid ?? field?.invalid ?? false;

  /* The input holds what the list shows. `DataTransfer` is how a script
     builds a file list; where it is missing, an emptied list at least empties
     the input. After every render and not only when the list changes: a
     controlled caller who refuses a choice keeps the same list, while the
     browser has already put the refused files into the input. */
  useEffect(() => {
    const element = input.current;
    if (!element) return;
    if (typeof DataTransfer === "function") {
      const transfer = new DataTransfer();
      for (const file of files) transfer.items.add(file);
      element.files = transfer.files;
    } else if (files.length === 0) element.value = "";
  });

  /* A removed row takes its button along: the focus goes to the neighbour's, at last to the input.
     Not where it has been taken elsewhere meanwhile (an owner who removes later). */
  useEffect(() => {
    const pending = removed.current;
    if (!pending || files.length >= pending.count) return;
    removed.current = null;
    const active = activeIn(zone.current);
    if (active && active !== document.body && !zone.current?.contains(active)) return;
    const buttons = zone.current?.querySelectorAll<HTMLButtonElement>("li > button");
    (buttons?.[pending.index] ?? buttons?.[pending.index - 1] ?? input.current)?.focus();
  });

  // A reset empties the input itself; the list follows it, to the files the field started with.
  useFormReset(input, () => {
    const start = props.defaultValue ?? NO_FILES;
    if (files.length !== start.length || files.some((file, index) => file !== start[index])) {
      setRejected([]);
      commit([...start]);
    }
  });

  const take = (offered: File[]) => {
    const taken = offered.filter((file) => accepts(file, accept));
    const refused = offered.filter((file) => !taken.includes(file)).map((file) => file.name);
    setRejected(refused);
    /* Said as well as shown: the dialog's "all files" lets a keyboard user
       choose a file `accept` refuses, and the line beneath the list is out
       of their way. */
    if (refused.length > 0) announce(refused.map((name) => wording.fileNotAccepted(name)).join(". "), input.current);
    // Nothing taken, something refused: the list stays as it was.
    if (taken.length === 0 && refused.length > 0) return;
    if (!multiple) return commit(taken.slice(0, 1));
    const all = new Map([...files, ...taken].map((file) => [identity(file), file]));
    // Not by size: the list given may hold one file twice.
    const had = new Set(files.map(identity));
    if (taken.some((file) => !had.has(identity(file)))) commit([...all.values()]);
  };

  /* Asked of the input, not of the prop: a `<fieldset disabled>` around it locks it too. */
  const locked = () => input.current?.matches(":disabled") ?? false;

  /* A drag that carries files is caught even by a disabled zone: not taking
     it would let the browser open the file in place of the page. */
  const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

  const keyText = multiple ? wording.chooseFiles : wording.chooseFile;

  return (
    <div
      ref={zone}
      className={cx(styles.zone, dragging && styles.dragging, isInvalid && styles.invalidZone, className)}
      style={style}
      data-dragging={dragging ? "" : undefined}
      /* The zone's texts belong to the inactive control; said so, a screen
         reader and a contrast check read them as such (WCAG 1.4.3). */
      aria-disabled={disabled || undefined}
      onDragEnter={(event) => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        if (!locked()) setDragging(true);
      }}
      onDragOver={(event) => {
        if (!carriesFiles(event)) return;
        event.preventDefault(); // this is what makes the zone a drop target
        event.dataTransfer.dropEffect = locked() ? "none" : "copy";
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault(); // the browser would open the file instead
        setDragging(false);
        if (!locked()) take(Array.from(event.dataTransfer?.files ?? []));
      }}
    >
      <span className={styles.key}>
        <input
          ref={mergeRefs(ref, input)}
          type="file"
          id={id ?? field?.id}
          aria-label={field ? undefined : keyText}
          aria-describedby={rest["aria-describedby"] ?? field?.describedBy}
          aria-required={field?.required || undefined}
          aria-invalid={isInvalid || undefined}
          className={cx(styles.input, isInvalid && styles.invalid)}
          {...rest}
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={(event) => take(Array.from(event.target.files ?? []))}
        />
        <span className={styles.face} aria-hidden="true">
          {keyText}
        </span>
      </span>
      <span className={styles.hint}>{multiple ? wording.dropFiles : wording.dropFile}</span>
      {files.length > 0 && (
        <ul className={styles.list}>
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className={styles.file}>
              <span className={styles.name}>{file.name}</span>
              <span className={styles.size}>{sizeOf(file.size, formats)}</span>
              <button
                type="button"
                className={styles.remove}
                aria-label={wording.removeFile(file.name)}
                disabled={disabled}
                onClick={() => {
                  setRejected([]);
                  removed.current = { index, count: files.length };
                  commit(files.filter((_, i) => i !== index));
                }}
              >
                <CrossGlyph />
              </button>
            </li>
          ))}
        </ul>
      )}
      {rejected.map((name, index) => (
        <p key={index} className={styles.rejected}>
          {wording.fileNotAccepted(name)}
        </p>
      ))}
    </div>
  );
}
