/* A verdict column's `limits` and `format` are typed at the row. Compiled by
   `typecheck`; the lines under `@ts-expect-error` must yield an error. */

import type { LimitSet, NumberFormat } from "@umriss-ui/core";
import { useTable } from "../src";
import type { Table } from "../src";

interface Measure {
  id: string;
  now: number | null;
  limits?: LimitSet;
  format?: NumberFormat;
}

declare const measures: Measure[];

export function Card() {
  const t: Table<Measure> = useTable(measures, { rowKey: (m) => m.id });
  const { Table: Frame, VerdictColumn } = t;
  return (
    <Frame>
      <VerdictColumn value="now" label="Now" limits={(m) => m.limits} format={(m) => m.format} />
      <VerdictColumn id="twice" label="Twice" value={(m) => m.now} limits={(m) => m.limits} format={(m) => m.format} />
      <VerdictColumn value="now" label="Fixed" limits={{ limits: [] }} format="percent" />
      {/* @ts-expect-error the row has no such field */}
      <VerdictColumn value="now" label="Now" limits={(m) => m.missing} />
      {/* @ts-expect-error a format is no number */}
      <VerdictColumn value="now" label="Now" limits={{}} format={(m) => m.now} />
    </Frame>
  );
}
