import type { LimitSet, NumberFormat } from "@umriss-ui/core";
import { useTable } from "../../../src";

export const title = "A limit per row";

export const lead = "Where each row is a measure of its own, give `limits` and `format` as functions of the row; a row without a rule shows its value and no verdict.";

interface Measure {
  name: string;
  now: number;
  limits?: LimitSet;
  format?: NumberFormat;
}

const MEASURES: Measure[] = [
  {
    name: "Line availability",
    now: 0.912,
    limits: { limits: [{ value: 0.93, side: "lower", severity: "warning" }] },
    format: "percent",
  },
  {
    name: "Scrap rate",
    now: 0.014,
    limits: { limits: [{ value: 0.02, side: "upper", severity: "warning" }] },
    format: "percent",
  },
  {
    name: "Changeover (min)",
    now: 47,
    limits: {
      limits: [
        { value: 30, side: "upper", severity: "warning" },
        { value: 45, side: "upper", severity: "alarm" },
      ],
    },
  },
  { name: "Units produced", now: 41200, format: "count" },
];

export default function ALimitPerRow() {
  const { Table, Column, VerdictColumn } = useTable(MEASURES, { rowKey: (m) => m.name });

  return (
    <Table aria-label="Scorecard of the week">
      <Column value="name" label="Measure" rowHeader />
      <VerdictColumn value="now" label="Now" limits={(m) => m.limits} format={(m) => m.format} aggregate="worst" />
    </Table>
  );
}
