// @vitest-environment jsdom
/* `limits` and `format` of a verdict column as functions of the row. */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DEFAULT_WORDING } from "@umriss-ui/core";
import type { LimitSet, NumberFormat } from "@umriss-ui/core";
import { csv, useTable } from "../src";
import type { Table } from "../src";

interface Measure {
  id: string;
  now: number | null;
  limits?: LimitSet;
  format?: NumberFormat;
}

const upper = (value: number, severity: "warning" | "alarm"): LimitSet => ({ limits: [{ value, side: "upper", severity }] });

const MEASURES: Measure[] = [
  { id: "open", now: 41200 },
  { id: "warn", now: 0.5, limits: upper(0.4, "warning"), format: "percent" },
  { id: "ok", now: 1, limits: upper(2, "alarm") },
  { id: "none", now: null },
  { id: "unknown", now: null, limits: upper(2, "alarm") },
];

let current: Table<Measure> | null = null;
const capture = (t: Table<Measure>) => {
  current = t;
};

function Card({ rows = MEASURES }: { rows?: Measure[] }) {
  const t = useTable(rows, { rowKey: (m) => m.id });
  capture(t);
  const { Table: Frame, Column, VerdictColumn } = t;
  return (
    <Frame aria-label="Scorecard">
      <Column value="id" label="Measure" rowHeader />
      {/* New functions on every render: neither may loop. */}
      <VerdictColumn value="now" label="Now" limits={(m) => m.limits} format={(m) => m.format} aggregate="worst" />
    </Frame>
  );
}

const rowsNow = () => [...document.querySelectorAll("tbody tr")].map((tr) => tr.children[0]!.textContent);
const cell = (at: number) => document.querySelectorAll("tbody tr")[at]!.children[1]!;
const footer = () => document.querySelector("tfoot")?.textContent;
const sortBy = (direction: "asc" | "desc") => act(() => current!.setView({ sort: [{ column: "now", direction }] }));

describe("a verdict column with limits per row", () => {
  it("reads each row against its own limits and writes it in its own format", () => {
    const { rerender } = render(<Card />);
    rerender(<Card />);
    expect(cell(1).textContent).toBe(`▲50%+10%${DEFAULT_WORDING.verdictWarning}`);
    expect(cell(2).textContent).toBe(`✓1${DEFAULT_WORDING.verdictOk}`);
    expect(cell(4).querySelector("[data-verdict]")!.getAttribute("data-verdict")).toBe("unknown");
  });

  it("leaves a row without limits neutral, and without a value too absent", () => {
    render(<Card />);
    expect(cell(0).textContent).toBe("41,200");
    expect(cell(0).querySelector("[data-verdict], [title]")).toBeNull();
    expect(cell(3).textContent).toBe(`—${DEFAULT_WORDING.cellAbsentValue}`);
  });

  it("puts rows without limits last by verdict, both ways, and exports their numbers", () => {
    render(<Card />);
    sortBy("asc");
    expect(rowsNow()).toEqual(["ok", "unknown", "warn", "open", "none"]);
    sortBy("desc");
    expect(rowsNow()).toEqual(["warn", "unknown", "ok", "open", "none"]);
    expect(current!.exportAs(csv)).toContain("open,41200");
  });

  it("names the worst in its own format, and nothing where no row has limits", () => {
    const { unmount } = render(<Card />);
    expect(footer()).toContain("▲50%+10%");
    unmount();
    render(<Card rows={[MEASURES[0]!]} />);
    expect(footer()).toContain(DEFAULT_WORDING.cellAbsentValue);
    expect(footer()).not.toContain("✓");
  });
});

describe("a verdict column's inputs", () => {
  const ROWS = [{ id: "a", now: 3 }, { id: "b", now: 9 }, { id: "c", now: 1 }];
  function Fixed({ limit, by }: { limit: number; by: "verdict" | "value" }) {
    const { Table: Frame, VerdictColumn } = useTable(ROWS, { rowKey: (r) => r.id });
    return (
      <Frame aria-label="One">
        <VerdictColumn value="now" label="Now" limits={upper(limit, "alarm")} sortBy={by} />
      </Frame>
    );
  }

  it("takes a fixed set that changed", () => {
    const { rerender, container } = render(<Fixed limit={5} by="verdict" />);
    rerender(<Fixed limit={2} by="verdict" />);
    expect(container.querySelector("[data-verdict]")!.getAttribute("data-verdict")).toBe("alarm");
  });

  it("takes a sortBy that changed", () => {
    const shown = () => screen.getAllByRole("row").slice(1).map((r) => Number.parseInt(r.textContent!.replace(/^\D+/, ""), 10));
    const { rerender } = render(<Fixed limit={5} by="verdict" />);
    fireEvent.click(screen.getByRole("button", { name: /Now/ }));
    expect(shown()).toEqual([3, 1, 9]);
    rerender(<Fixed limit={5} by="value" />);
    expect(shown()).toEqual([1, 3, 9]);
  });
});
