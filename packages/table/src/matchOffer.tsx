/* The line between toolbar and header in server mode: with the page ticked and
   more rows behind it, the offer to select all that match; once they are
   selected, that said and the way back. A status that comes with its words is
   not heard, so the line stays quiet and the library's voice says it. It stands only where it has something to say, so a page that is the
   whole set never gets it. */

import { useEffect, useRef } from "react";
import { Button, announce, useFormats, useWording } from "@umriss-ui/core";
import type { HookSnapshot } from "./registryEntries";
import styles from "./Table.module.css";

export function MatchOffer({ hook }: { hook: HookSnapshot }) {
  const wording = useWording();
  const formats = useFormats();
  const { selection, rows } = hook.publicSnapshot;
  /* The rows that match: a grouped page's `rowCount` counts lines. */
  const rowCount = hook.matches ?? 0;
  const matching = selection.allMatching;
  const pageTicked = rows.length > 0 && rows.every((row) => hook.isPicked(hook.rowKey(row)));
  const offered = matching || (pageTicked && rowCount > rows.length);
  const left = rowCount - selection.except.size;
  const words = !offered
    ? ""
    : matching
      ? wording.allMatchingSelected(left, formats.count(left))
      : `${wording.selectedOnPage(rows.length, formats.count(rows.length))} ${wording.selectAllMatching(rowCount, formats.count(rowCount))}`;
  const line = useRef<HTMLDivElement>(null);
  /* After the table's own count of the selection, which this sentence replaces. */
  useEffect(() => {
    if (words) queueMicrotask(() => announce(words, line.current));
  }, [words]);
  if (!offered) return null;
  return (
    <div ref={line} role="status" aria-live="off" data-select-matching className={styles.matchOffer}>
      {matching ? (
        <>
          {wording.allMatchingSelected(left, formats.count(left))}
          <Button size="sm" variant="ghost" onClick={selection.clear}>
            {wording.clearSelection}
          </Button>
        </>
      ) : (
        <>
          {wording.selectedOnPage(rows.length, formats.count(rows.length))}
          <Button size="sm" variant="ghost" onClick={selection.selectMatching}>
            {wording.selectAllMatching(rowCount, formats.count(rowCount))}
          </Button>
        </>
      )}
    </div>
  );
}
