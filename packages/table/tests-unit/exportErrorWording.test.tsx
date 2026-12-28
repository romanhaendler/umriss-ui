// @vitest-environment jsdom
/* What a reader is told when no file is written: the package's own limits in
   the wording's words, a caller's error in its own. */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@umriss-ui/core";
import { GERMAN_WORDING } from "@umriss-ui/core/wording/de";
import { Export, Toolbar, useTable, type ExportFormat } from "../src";
import { sheetXml } from "../src/xlsx/sheet";

const alertFor = (write: () => string) => {
  const format: ExportFormat = { extension: "x", mime: "text/plain", write };
  function Parts() {
    const { Table, Column } = useTable([{ id: "a", name: "Bolt" }], { rowKey: (p) => p.id });
    return (
      <Table aria-label="Parts">
        <Toolbar>
          <Export format={format} label="Write" />
        </Toolbar>
        <Column value="name" label="Name" rowHeader />
      </Table>
    );
  }
  render(
    <LanguageProvider wording={GERMAN_WORDING}>
      <Parts />
    </LanguageProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Write" }));
  return screen.getByRole("alert").textContent;
};

describe("A failed export", () => {
  it("names a limit of the sheet in the wording's language", () => {
    const columns = Array.from({ length: 16_385 }, () => ({ label: "a" }));
    expect(alertFor(() => sheetXml({ columns, rows: [] } as never))).toBe("Zu viele Spalten für ein Excel-Blatt (höchstens 16.384)");
  });

  it("keeps the message of a caller's own format", () => {
    expect(
      alertFor(() => {
        throw new Error("No printer");
      }),
    ).toBe("No printer");
  });
});
