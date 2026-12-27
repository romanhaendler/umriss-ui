import { useLayoutEffect, useState } from "react";

/** Which narrow layout the range panels take while `open`: the window's width counted in the root's type size, which a
    media query cannot read. At the default 16px the steps are 760px and 600px. */
export function useNarrow(open: boolean): { presetsAbove: boolean; stacked: boolean } {
  const [width, setWidth] = useState(Infinity);
  useLayoutEffect(() => {
    if (!open) return;
    const read = () => setWidth(window.innerWidth / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16));
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, [open]);
  return { presetsAbove: width <= 47.5, stacked: width <= 37.5 };
}
