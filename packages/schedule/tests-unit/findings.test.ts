/* Findings: overlaps on a lane and violated dependencies.

   The expected values are worked out by hand from the fixtures, in minutes
   after a fixed morning - never by running the module's own arithmetic. */

import { describe, expect, it } from "vitest";
import { findings, inBlockedTime, violatedDependencies, overlapDepth, overlaps } from "../src/findings";
import type { BlockedTime, Subtask, Dependency } from "../src/model";

const MIN = 60_000;
const at = (minutes: number) => Date.UTC(2026, 2, 17, 6, 0) + minutes * MIN;

function subtask(id: string, lane: string, from: number, to: number, extra: Partial<Subtask> = {}): Subtask {
  return { id, task: "t", lane, from: at(from), to: at(to), ...extra };
}

describe("overlaps", () => {
  it("finds two subtasks that cover the same time on one lane", () => {
    const found = overlaps([subtask("a", "press", 0, 60), subtask("b", "press", 45, 90)]);
    expect(found).toEqual([{ lane: "press", first: "a", second: "b", from: at(45), to: at(60) }]);
  });

  it("does not count touching at a shared edge", () => {
    expect(overlaps([subtask("a", "press", 0, 60), subtask("b", "press", 60, 90)])).toEqual([]);
  });

  it("does not compare subtasks on different lanes", () => {
    expect(overlaps([subtask("a", "press", 0, 60), subtask("b", "saw", 30, 90)])).toEqual([]);
  });

  it("counts a lead-out that reaches into the next subtask's lead-in", () => {
    const found = overlaps([
      subtask("a", "press", 0, 60, { leadOut: 20 * MIN }),
      subtask("b", "press", 90, 120, { leadIn: 15 * MIN }),
    ]);
    // a occupies until 80, b from 75.
    expect(found).toEqual([{ lane: "press", first: "a", second: "b", from: at(75), to: at(80) }]);
  });

  it("names the earlier-starting subtask first, whatever the order of the data", () => {
    const found = overlaps([subtask("late", "press", 30, 90), subtask("early", "press", 0, 60)]);
    expect(found.map((o) => [o.first, o.second])).toEqual([["early", "late"]]);
  });

  it("reports every pair of three subtasks on one lane that cover each other", () => {
    const found = overlaps([
      subtask("a", "press", 0, 100),
      subtask("b", "press", 10, 20),
      subtask("c", "press", 15, 30),
    ]);
    expect(found.map((o) => `${o.first}/${o.second}`).sort()).toEqual(["a/b", "a/c", "b/c"]);
  });

  it("ignores a subtask that covers no time", () => {
    expect(overlaps([subtask("a", "press", 0, 60), subtask("b", "press", 30, 30)])).toEqual([]);
  });
});

describe("overlapDepth", () => {
  it("offsets a subtask by the number of earlier ones in the data it covers", () => {
    const depth = overlapDepth([
      subtask("a", "press", 0, 100),
      subtask("b", "press", 10, 20),
      subtask("c", "press", 15, 30),
      subtask("d", "press", 200, 300),
    ]);
    expect(Object.fromEntries(depth)).toEqual({ a: 0, b: 1, c: 2, d: 0 });
  });

  it("keeps an offset when a later subtask joins", () => {
    const before = overlapDepth([subtask("a", "press", 0, 100), subtask("b", "press", 10, 20)]);
    const after = overlapDepth([subtask("a", "press", 0, 100), subtask("b", "press", 10, 20), subtask("c", "press", 5, 8)]);
    expect(after.get("a")).toBe(before.get("a"));
    expect(after.get("b")).toBe(before.get("b"));
  });
});

describe("violatedDependencies", () => {
  const cut = subtask("cut", "saw", 0, 60, { leadOut: 10 * MIN });
  const press = subtask("press", "press", 100, 160, { leadIn: 20 * MIN });

  it("finds nothing where the dependency fits", () => {
    // leaves after the lead-out (70), arrives before the lead-in (80): 10 minutes.
    const dependency: Dependency = { id: "x", predecessor: "cut", successor: "press", lag: 10 * MIN };
    expect(violatedDependencies([cut, press], [dependency])).toEqual([]);
  });

  it("finds a dependency that does not fit, and by how much", () => {
    const dependency: Dependency = { id: "x", predecessor: "cut", successor: "press", lag: 25 * MIN };
    expect(violatedDependencies([cut, press], [dependency])).toEqual([
      { dependency: "x", departure: at(70), arrival: at(80), shortBy: 15 * MIN },
    ]);
  });

  it("anchors at the main time where the dependency says so", () => {
    // leaves at the main end (60), arrives at the main start (100): 40 minutes.
    const dependency: Dependency = { id: "x", predecessor: "cut", successor: "press", lag: 45 * MIN, leaves: "main", arrives: "main" };
    expect(violatedDependencies([cut, press], [dependency])).toEqual([
      { dependency: "x", departure: at(60), arrival: at(100), shortBy: 5 * MIN },
    ]);
  });

  it("finds a successor that starts before its predecessor ends", () => {
    const early = subtask("press", "press", 30, 90);
    const dependency: Dependency = { id: "x", predecessor: "cut", successor: "press", lag: 0 };
    expect(violatedDependencies([cut, early], [dependency])).toEqual([
      { dependency: "x", departure: at(70), arrival: at(30), shortBy: 40 * MIN },
    ]);
  });

  it("passes over a dependency whose subtasks are not in the data", () => {
    const dependency: Dependency = { id: "x", predecessor: "cut", successor: "missing", lag: 5 * MIN };
    expect(violatedDependencies([cut], [dependency])).toEqual([]);
  });
});

describe("findings", () => {
  it("gives both kinds at once", () => {
    const result = findings(
      [subtask("a", "press", 0, 60), subtask("b", "press", 30, 90)],
      [{ id: "x", predecessor: "a", successor: "b", lag: 0 }],
    );
    expect(result.overlaps).toHaveLength(1);
    expect(result.violatedDependencies).toEqual([{ dependency: "x", departure: at(60), arrival: at(30), shortBy: 30 * MIN }]);
  });
});

describe("inBlockedTime", () => {
  const leave: BlockedTime = { id: "leave", lane: "anna", from: at(60), to: at(180), label: "Leave" };

  it("finds a subtask that covers blocked time on its lane, with the time it covers", () => {
    expect(inBlockedTime([subtask("a", "anna", 0, 90)], [leave])).toEqual([
      { subtask: "a", blocked: "leave", lane: "anna", from: at(60), to: at(90) },
    ]);
  });

  it("does not count touching at a shared edge", () => {
    expect(inBlockedTime([subtask("a", "anna", 0, 60), subtask("b", "anna", 180, 200)], [leave])).toEqual([]);
  });

  it("does not compare with blocked time on another lane", () => {
    expect(inBlockedTime([subtask("a", "ben", 0, 90)], [leave])).toEqual([]);
  });

  it("counts a lead-in that reaches into blocked time", () => {
    // b's main time starts at 190, its lead-in at 170.
    expect(inBlockedTime([subtask("b", "anna", 190, 240, { leadIn: 20 * MIN })], [leave])).toEqual([
      { subtask: "b", blocked: "leave", lane: "anna", from: at(170), to: at(180) },
    ]);
  });

  it("reports a subtask once per blocked interval it covers", () => {
    const service: BlockedTime = { id: "service", lane: "anna", from: at(200), to: at(220) };
    const found = inBlockedTime([subtask("a", "anna", 100, 210)], [leave, service]);
    expect(found.map((f) => f.blocked)).toEqual(["leave", "service"]);
  });

  it("is part of findings, and empty without blocked time", () => {
    const work = [subtask("a", "anna", 0, 90)];
    expect(findings(work, []).inBlockedTime).toEqual([]);
    expect(findings(work, [], [leave]).inBlockedTime).toHaveLength(1);
  });
});

describe("what covers no time of another", () => {
  it("offsets neither a subtask touching its neighbour nor one of no length", () => {
    const depth = overlapDepth([subtask("a", "press", 0, 60), subtask("b", "press", 60, 90), subtask("c", "press", 30, 30)]);
    expect([...depth.values()]).toEqual([0, 0, 0]);
  });
});
