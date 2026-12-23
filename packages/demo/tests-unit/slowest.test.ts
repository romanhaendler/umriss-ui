/* The list at the end of `pnpm check` (scripts/slowest.ts). */
import { describe, expect, it } from "vitest";
import { slowest } from "../../../scripts/slowest.ts";

const file = (name: string, startTime: number, endTime: number) => ({ name, startTime, endTime });

describe("the slowest test files", () => {
  it("lists the ten longest of all reports, longest first, from the root", () => {
    const many = Array.from({ length: 11 }, (_, i) => file(`/repo/packages/a/${i}.test.ts`, 0, (i + 1) * 100));
    const lines = slowest([{ testResults: many }, { testResults: [file("/repo/packages/b/big.test.ts", 1000, 13_345)] }], "/repo");
    expect(lines).toHaveLength(10);
    expect(lines.slice(0, 2)).toEqual([" 12.3 s  packages/b/big.test.ts", "  1.1 s  packages/a/10.test.ts"]);
  });
});
