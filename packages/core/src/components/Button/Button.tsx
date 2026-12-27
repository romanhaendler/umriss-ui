import { Children, isValidElement } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "../../lib/cx";
import type { RefProp } from "../../lib/refProp";
import { useControlSize } from "../../lib/controlSize";
import type { ControlSize } from "../../lib/controlSize";
import { Spinner } from "../Spinner";
import { Tooltip } from "../Tooltip";
import styles from "./Button.module.css";

/** How loud a button is: `primary` for the one main action, `secondary` by
    default, `ghost` quiet in the accent, `plain` quiet and neutral, `danger`
    for a destructive action. */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "plain" | "danger";
/** A button's two heights - the controls' (`ControlSize`). */
export type ButtonSize = ControlSize;

/** The props of `Button`: a native button's attributes and its look. */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, RefProp<HTMLButtonElement> {
  /** How loud the button is. `primary` exactly once per surface - two main
      actions side by side are no longer a main action. `ghost` is quiet in the
      accent, `plain` quiet and neutral. */
  variant?: ButtonVariant;
  /** `sm` for buttons in header bars and table rows, `md` otherwise.
      @default the size of a `ControlSizeProvider` around it, else `"md"` */
  size?: ButtonSize;
  /** Shows a loading indicator and locks the button. */
  loading?: boolean;
}

/* An ellipsis needs one run of text in one box: beside an element, text and
   numbers that lie together go into a span. */
function inRuns(children: ReactNode): ReactNode {
  const parts = Children.toArray(children);
  if (!parts.some(isValidElement)) return children;
  const out: ReactNode[] = [];
  let text = "";
  const flush = () => {
    if (text.trim()) out.push(<span key={`run-${out.length}`} className={styles.run}>{text}</span>);
    text = "";
  };
  for (const part of parts) {
    if (typeof part === "string" || typeof part === "number") text += part;
    else {
      flush();
      out.push(part);
    }
  }
  flush();
  return out;
}

/** A button with a label. `primary` once per surface; `loading` shows a
    spinner and locks it. `type` is `button` unless you say otherwise. */
export function Button({
  ref,
  variant = "secondary",
  size: ownSize,
  loading = false,
  disabled,
  className,
  children,
  type,
  onClick,
  ...rest
}: ButtonProps) {
  const size = useControlSize(ownSize);
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      className={cx(styles.button, styles[variant], styles[size], className)}
      disabled={disabled}
      aria-busy={loading || undefined}
      // Loading is not `disabled`: a disabled button drops the focus a pressed submit holds.
      aria-disabled={loading && !disabled ? true : undefined}
      {...rest}
      onClick={loading ? (event) => event.preventDefault() : onClick}
    >
      {loading && <Spinner className={styles.spinner} />}
      <span className={styles.label}>{inRuns(children)}</span>
    </button>
  );
}

/** The props of `IconButton`: a `Button`'s, with a required `aria-label` and
    the icon as its only child. */
export interface IconButtonProps
  extends Omit<ButtonProps, "aria-label" | "aria-labelledby" | "title" | "children"> {
  /** The name: what a screen reader announces and the tooltip shows. Required -
      an icon alone names nothing. */
  "aria-label": string;
  /** The icon: an SVG, a glyph of the set or an icon font's element. The
      button sets its size - `--u-icon-size`, `--u-icon-size-sm` at `sm`. */
  children: ReactNode;
  /** How loud the button is; `plain` is quiet and neutral, and the rest mean
      what they mean on a `Button`. */
  variant?: ButtonVariant;
}

/** A button that shows only an icon: square, named by its `aria-label`, and
    that name shown as a tooltip. Everything else is a `Button`'s. */
export function IconButton({ ref, variant = "plain", className, ...rest }: IconButtonProps) {
  return (
    <Tooltip content={rest["aria-label"]}>
      <Button ref={ref} variant={variant} className={cx(styles.square, className)} {...rest} />
    </Tooltip>
  );
}
