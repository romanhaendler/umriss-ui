/* `absent` is typed at the row, and `children` keeps its parameter without
   null. Compiled by `typecheck`; the lines under `@ts-expect-error` must yield
   an error. */

import { column, useTable } from "../src";
import type { Table } from "../src";

interface Event {
  id: string;
  count: number | null;
}

declare const events: Event[];
const preset = column<{ count: number | null }>({ value: "count", label: "Count", absent: (r) => r.count });

export function Absent() {
  const t: Table<Event> = useTable(events, { rowKey: (e) => e.id });
  const { Table: Frame, Column, VerdictColumn } = t;
  return (
    <Frame>
      <Column {...preset} />
      <Column value="count" label="Count" aggregate="sum" absent={(e) => e.id}>
        {(n) => n.toFixed(0)}
      </Column>
      <Column id="double" label="Double" value={(e) => e.count} absent={(e) => e.id} aggregate="sum">
        {(n) => n.toFixed(0)}
      </Column>
      <Column id="text" label="Text" value={(e) => e.id} absent="none" />
      {/* @ts-expect-error the row has no such field */}
      <Column value="count" label="Count" absent={(e) => e.missing} />
      {/* @ts-expect-error a verdict column's value is never absent */}
      <VerdictColumn value="count" label="Count" limits={{ limits: [] }} absent="none" />
    </Frame>
  );
}
