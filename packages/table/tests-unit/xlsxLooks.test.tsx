// @vitest-environment jsdom
/* What a reader of the workbook sees: a bold head that stays, a bold totals line, long whole numbers in full. */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Export, Toolbar, useTable } from "../src";
import { xlsx } from "../src/xlsx";
import { sheetXml } from "../src/xlsx/sheet";
import type { ExportSheet } from "../src/types";

const doc = (xml: string) => new DOMParser().parseFromString(xml, "application/xml");
const cells = (xml: string) => new Map([...doc(xml).getElementsByTagName("c")].map((c) => [c.getAttribute("r")!, c]));
const style = (xml: string, ref: string) => cells(xml).get(ref)!.getAttribute("s");

async function exported(ui: React.ReactElement) {
  let blob!: Blob;
  URL.createObjectURL = vi.fn((b: Blob | MediaSource) => ((blob = b as Blob), "blob:x"));
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(ui);
  fireEvent.click(screen.getByRole("button", { name: "Excel" }));
  /* The entries are stored uncompressed, so the XML is in the bytes. */
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new TextDecoder().decode(reader.result as ArrayBuffer));
    reader.readAsArrayBuffer(blob);
  });
}
const sheetPart = (file: string) => /<worksheet[\s\S]*<\/worksheet>/.exec(file)![0];

describe("the workbook's head", () => {
  it("is bold and frozen, the parts of a worksheet in the order Excel requires", () => {
    const xml = sheetXml({ columns: [{ label: "A" }], rows: [["x"]] });
    expect([...doc(xml).documentElement.children].map((e) => e.tagName)).toEqual(["sheetViews", "cols", "sheetData"]);
    const pane = doc(xml).getElementsByTagName("pane")[0]!;
    expect([pane.getAttribute("ySplit"), pane.getAttribute("topLeftCell"), pane.getAttribute("state")]).toEqual(["1", "A2", "frozen"]);
    expect(style(xml, "A1")).toBe("3");
    expect(style(xml, "A2")).toBeNull();
  });
});

describe("a whole number of twelve digits and more", () => {
  const sheet: ExportSheet = {
    columns: [{ label: "Order", width: 40 }, { label: "Short" }, { label: "Long" }],
    rows: [[4006381333931, 99999999999, 9007199254740991]],
  };
  it("is written in full, its column wide enough", () => {
    const xml = sheetXml(sheet);
    /* 6 is the number format "0". */
    expect(style(xml, "A2")).toBe("6");
    expect(cells(xml).get("A2")!.textContent).toBe("4006381333931");
    expect(style(xml, "B2")).toBeNull();
    expect(Number(doc(xml).getElementsByTagName("col")[0]!.getAttribute("width"))).toBeGreaterThanOrEqual(14);
  });
  it("is a text beyond the fifteen digits Excel keeps", () => {
    const cell = cells(sheetXml(sheet)).get("C2")!;
    expect([cell.getAttribute("t"), cell.textContent]).toEqual(["inlineStr", "9007199254740991"]);
  });
});

const ROWS = [
  { id: "a", order: 4006381333931, amount: 1.5, code: "007", day: new Date(2026, 0, 2) },
  { id: "b", order: 4006381333948, amount: 2.25, code: "0100", day: new Date(2026, 0, 9) },
];

function Orders({ totals }: { totals?: boolean }) {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id });
  return (
    <Table aria-label="Orders">
      <Toolbar>
        <Export format={xlsx} label="Excel" />
      </Toolbar>
      <Column value="id" label="Id" rowHeader />
      <Column value="order" label="Order" />
      <Column value="amount" label="Amount" aggregate={totals ? "sum" : undefined} />
      <Column value="code" label="Code" />
      <Column value="day" label="Day" aggregate={totals ? "max" : undefined} />
    </Table>
  );
}

describe("the totals", () => {
  it("stand bold under the rows, typed as their columns are", async () => {
    const xml = sheetPart(await exported(<Orders totals />));
    const found = cells(xml);
    expect([found.get("C4")!.textContent, found.get("C4")!.getAttribute("s")]).toEqual(["3.75", "3"]);
    /* 4 is a bold day. */
    expect([found.get("E4")!.textContent, found.get("E4")!.getAttribute("s")]).toEqual(["46031", "4"]);
    expect([found.get("A4")!.textContent, found.get("B4")!.textContent]).toEqual(["", ""]);
  });

  it("are no line of a table without aggregates", async () => {
    const xml = sheetPart(await exported(<Orders />));
    expect(doc(xml).getElementsByTagName("row")).toHaveLength(3);
  });
});

/* What a format is handed. */
function written(ui: React.ReactElement) {
  fireEvent.click((render(ui), screen.getByRole("button", { name: "Excel" })));
}
const grab = (into: (sheet: ExportSheet) => void) => ({ extension: "x", mime: "x", write: (sheet: ExportSheet) => (into(sheet), "") });

describe("the totals a format is handed", () => {
  it("count what stands in the column, a tree's top level only", () => {
    let sheet!: ExportSheet;
    interface Part { id: string; grams: number; parts: Part[] }
    const rows: Part[] = [{ id: "a", grams: 1500, parts: [{ id: "a1", grams: 1500, parts: [] }] }];
    function Tree() {
      const { Table, Column } = useTable(rows, { rowKey: (r) => r.id, childRows: (r) => r.parts });
      return (
        <Table aria-label="Parts">
          <Toolbar>
            <Export format={grab((s) => (sheet = s))} label="Excel" onExport={() => {}} />
          </Toolbar>
          <Column value="id" label="Id" rowHeader />
          <Column value="grams" label="Kilograms" aggregate="sum" exportValue={(g) => g / 1000} />
        </Table>
      );
    }
    written(<Tree />);
    expect(sheet.rows.map((r) => r[2])).toEqual([1.5, 1.5]);
    expect(sheet.totals).toEqual([undefined, undefined, 1.5]);
  });

  it("are a server's over every match, never under one page of them", async () => {
    let sheet: ExportSheet | undefined;
    const page = [{ id: "a", n: 1 }];
    const all = [...page, { id: "b", n: 2 }];
    function Served({ every }: { every?: boolean }) {
      const { Table, Column } = useTable(page, {
        rowKey: (r) => r.id,
        server: true,
        rowCount: 2,
        totals: { n: 3 },
        onRequest: () => {},
        exportRows: every ? () => Promise.resolve(all) : undefined,
      });
      return (
        <Table aria-label="Parts">
          <Toolbar>
            <Export format={grab((s) => (sheet = s))} label="Excel" onExport={() => {}} />
          </Toolbar>
          <Column value="id" label="Id" rowHeader />
          <Column value="n" label="N" aggregate="sum" />
        </Table>
      );
    }
    written(<Served />);
    expect(sheet!.totals).toBeUndefined();
    cleanup();
    sheet = undefined;
    written(<Served every />);
    await waitFor(() => expect(sheet?.totals).toEqual([undefined, 3]));
  });
});
