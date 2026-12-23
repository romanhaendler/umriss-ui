/* The sign before a VerdictColumn's excess says on which side of the limit the value lies. */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
    expect(cells(render(<Uptime />).container)).toEqual(["▲70−15Warning limit exceeded", "■100+2Alarm limit exceeded"]);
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
    expect(cells(render(<Signed />).container)).toEqual(["▲+70−15Warning limit exceeded", "■+100+2Alarm limit exceeded"]);
  });
});
