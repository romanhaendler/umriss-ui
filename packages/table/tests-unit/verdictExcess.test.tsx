// @vitest-environment jsdom
/* The sign before a VerdictColumn's excess says on which side of the limit the value lies. */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { NumberFormat } from "@umriss-ui/core";
import { useTable } from "../src";

const ROWS = [
  { id: "low", now: 70 },
  { id: "high", now: 100 },
];

const LIMITS = {
  limits: [
    { value: 85, side: "lower" as const, severity: "warning" as const },
    { value: 98, side: "upper" as const, severity: "alarm" as const },
  ],
};

function Uptime() {
  const { Table, VerdictColumn } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <Table aria-label="Uptime">
      <VerdictColumn value="now" label="Uptime" limits={LIMITS} />
    </Table>
  );
}

const cells = (container: HTMLElement) => Array.from(container.querySelectorAll("tbody [data-verdict]"), (cell) => cell.textContent);

describe("the excess of a VerdictColumn", () => {
  it("stands with a minus below a lower limit and a plus above an upper one", () => {
    expect(cells(render(<Uptime />).container)).toEqual(["▲70−15Warning limit breached", "■100+2Alarm limit breached"]);
  });
});

describe("the excess under a format that signs numbers", () => {
  it("carries the side's sign alone", () => {
    function Signed() {
      const { Table, VerdictColumn } = useTable(ROWS, { rowKey: (r) => r.id });
      return (
        <Table aria-label="Uptime">
          <VerdictColumn value="now" label="Uptime" limits={LIMITS} format={{ signDisplay: "always" }} />
        </Table>
      );
    }
    expect(cells(render(<Signed />).container)).toEqual(["▲+70−15Warning limit breached", "■+100+2Alarm limit breached"]);
  });
});

describe("an excess the format would write as zero", () => {
  const excessOf = (now: number, format?: NumberFormat) => {
    function Small() {
      const { Table, VerdictColumn } = useTable([{ id: "a", now }], { rowKey: (r) => r.id });
      return (
        <Table aria-label="Uptime">
          <VerdictColumn value="now" label="Uptime" limits={{ limits: [{ value: 1, side: "upper", severity: "alarm" }] }} format={format} />
        </Table>
      );
    }
    return render(<Small />).container.querySelector("tbody [data-verdict]")!.textContent!.replace("Alarm limit breached", "").replace("■", "");
  };

  it("has one significant digit, in the same notation and unit", () => {
    expect(excessOf(1.04, { decimals: 1 })).toBe("1.0+0.04");
    expect(excessOf(1.0036, "percent")).toBe("100%+0.4%");
    expect(excessOf(1.4, "count")).toBe("1.4+0.4");
    expect(excessOf(1.002, { style: "unit", unit: "celsius", maximumFractionDigits: 0 })).toBe("1°C+0.002°C");
    expect(excessOf(1.001, { decimals: 1, roundingIncrement: 5 } as NumberFormat)).toBe("1.0+0.001");
  });

  it("is written as before where the format shows it", () => {
    expect(excessOf(1.06, { decimals: 1 })).toBe("1.1+0.1");
    expect(excessOf(2.25, { decimals: 2 })).toBe("2.25+1.25");
  });
});
