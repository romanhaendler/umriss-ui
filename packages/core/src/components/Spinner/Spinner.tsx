import { useEffect, useRef, useState } from "react";
import type { CSSProperties, SVGAttributes } from "react";
import { cx } from "../../lib/cx";
import { mergeRefs } from "../../lib/mergeRefs";
import type { RefProp } from "../../lib/refProp";
import { ANNOUNCE_REST } from "../../lib/announce";
import styles from "./Spinner.module.css";
import { useWording } from "../../lib/language";

/** The props of `Spinner`. */
export interface SpinnerProps extends SVGAttributes<SVGSVGElement>, RefProp<SVGSVGElement> {
  /** Edge length in pixels. */
  size?: number;
}

/** Restrained loading indicator; inherits the text colour of its context. */
export function Spinner({ ref, size = 14, className, style, ...rest }: SpinnerProps) {
  const wording = useWording();
  /* The stylesheet beats an SVG attribute: a given `width` or `height` is said
     in the style too. A number as a string has no unit a style would take. */
  const length = (value: number | string | undefined) => Number(value) || value;
  /* A status is read out when its content changes, not when it appears: the
     name comes into it a moment after it stands. */
  const [said, setSaid] = useState(false);
  const own = useRef<SVGSVGElement>(null);
  useEffect(() => {
    // In a button it is part of the name, and never read out by itself: the button's text stays the caller's.
    if (own.current?.closest("button, a, [role^=menuitem]")) return;
    const later = setTimeout(() => setSaid(true), ANNOUNCE_REST);
    return () => clearTimeout(later);
  }, []);
  return (
    <svg
      ref={mergeRefs(ref, own)}
      className={cx(styles.spinner, className)}
      width={size}
      height={size}
      // In rem, so that it grows with the type.
      style={{ "--_edge": `${size / 16}rem`, width: length(rest.width), height: length(rest.height), ...style } as CSSProperties}
      viewBox="0 0 16 16"
      fill="none"
      /* The name is a default a caller may say better; the role is what the
         element is, and stays. */
      aria-label={wording.loading}
      {...rest}
      role="status"
    >
      {/* Unpainted, so that the words are there for a reader and not for the eye. */}
      {said && (
        <text fill="none" style={{ userSelect: "none" }}>
          {rest["aria-label"] ?? wording.loading}
        </text>
      )}
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M14.5 8A6.5 6.5 0 0 0 8 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
