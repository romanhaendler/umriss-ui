import { useEffect, useRef } from "react";

/** A held stepper: one step at once, then briskly more after a short run-up, down to one every
    `floor` ms. A `step` that returns false has nothing left to do and ends the repetition;
    `held` tells it that it is one. `off`: the field takes no steps, which ends it at once - a field
    disabled for a moment would otherwise go on by itself. */
export function useHold(step: (direction: 1 | -1, factor: number, held: boolean) => boolean, floor: number, off: boolean) {
  // The repetition reads this render's bounds, state and callbacks, not those of the press.
  const stepRef = useRef(step);
  // eslint-disable-next-line react-hooks/refs
  stepRef.current = step;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (off) stop();
  }, [off]);
  const start = (direction: 1 | -1, factor = 1) => {
    // A second press replaces the first one's repetition.
    stop();
    stepRef.current(direction, factor, false);
    const repeat = (delay: number) => {
      timer.current = setTimeout(() => {
        if (stepRef.current(direction, factor, true)) repeat(Math.max(floor, delay * 0.9));
      }, delay);
    };
    repeat(400);
  };
  return { start, stop };
}
