import { describe, expect, it } from "vitest";
import { nearestPlace, rowStep } from "../src/pack";

describe("nearestPlace", () => {
  /* Three small widgets (3x2) in twelve columns: the cells are 100 wide, 50
     high, the gap 10, so places 0, 1, 2 start at x 0, 330, 660. */
  const geometry = { cell: 100, unit: 50, gap: 10 };
  const spans = [{ columns: 3, rows: 2 }, { columns: 3, rows: 2 }, { columns: 3, rows: 2 }];
  const near = (index: number, x: number, y: number) => nearestPlace(spans, 12, index, x, y, geometry);

  it("keeps a widget held at its own corner where it is", () => {
    expect(near(1, 330, 0)).toBe(1);
  });

  it("takes the place whose corner is nearest to where the widget is held", () => {
    expect(near(0, 700, 0)).toBe(2);
    expect(near(2, -50, 0)).toBe(0);
  });

  it("answers from the pointer alone: the same point gives the same place from any widget's start", () => {
    expect(near(0, 330, 0)).toBe(1);
    expect(near(2, 330, 0)).toBe(1);
  });

  it("takes the last place when held below everything", () => {
    const halves = [{ columns: 6, rows: 2 }, { columns: 6, rows: 2 }, { columns: 6, rows: 2 }];
    expect(nearestPlace(halves, 12, 0, 0, 900, geometry)).toBe(2);
  });
});

describe("nearestPlace at its edges", () => {
  const spans = [{ columns: 3, rows: 1 }, { columns: 3, rows: 1 }];

  it("counts the gap between the cells", () => {
    // Place 1 begins at x = 3 · (100 + 60) = 480; without the gap it would be 300.
    expect(nearestPlace(spans, 12, 0, 230, 0, { cell: 100, unit: 50, gap: 60 })).toBe(0);
    const rows = [{ columns: 12, rows: 1 }, { columns: 12, rows: 1 }];
    // Place 1 begins at y = 50 + 60 = 110.
    expect(nearestPlace(rows, 12, 0, 0, 40, { cell: 100, unit: 50, gap: 60 })).toBe(0);
  });

  it("gives a tie to the earlier place", () => {
    expect(nearestPlace(spans, 12, 1, 165, 0, { cell: 100, unit: 50, gap: 10 })).toBe(0);
  });
});

describe("rowStep on a tie", () => {
  it("takes the earlier of two places equally near the widget's column", () => {
    const spans = [{ columns: 7, rows: 1 }, { columns: 3, rows: 1 }, { columns: 2, rows: 1 }];
    expect(rowStep(spans, 8, 0, 1)).toBe(1);
  });
});
