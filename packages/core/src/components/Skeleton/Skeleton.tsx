import type { HTMLAttributes } from "react";
import { cx } from "../../lib/cx";
import type { RefProp } from "../../lib/refProp";
import styles from "./Skeleton.module.css";

/** The props of `Skeleton`. */
export interface SkeletonProps extends HTMLAttributes<HTMLSpanElement>, RefProp<HTMLSpanElement> {
  /** Width, e.g. "120px" or "60%".
      @default "100%" */
  width?: string | number;
  /** Height, e.g. "12px" or 16. To hold the place of a line of text, make
      height and vertical margins add up to its line height.
      @default "12px" */
  height?: string | number;
  /** Circular shape, e.g. for an avatar placeholder; one of `width` and
      `height` gives both. */
  circle?: boolean;
}

/** Loading placeholder with a restrained shimmer; respects prefers-reduced-motion. */
export function Skeleton({ ref, width, height, circle = false, className, style, ...rest }: SkeletonProps) {
  if (circle) {
    width ??= height;
    height ??= width;
  }
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={cx(styles.skeleton, circle && styles.circle, className)}
      style={{ width, height, ...style }}
      {...rest}
    />
  );
}
