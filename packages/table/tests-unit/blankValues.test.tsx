// @vitest-environment jsdom
/* A text of nothing or of spaces only has a word where it would stand bare. */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { UmrissProvider } from "@umriss-ui/core";
import { german } from "@umriss-ui/core/wording/de";
import { useTable } from "../src";

const ROWS = [
  { id: "a", team: "" },
  { id: "b", team: "  " },
  { id: "c", team: "North" },
];

function Teams({ grouped }: { grouped?: boolean }) {
  const { Table, Column } = useTable(ROWS, { rowKey: (r) => r.id, defaultGrouping: grouped ? ["team"] : [] });
  return (
    <Table aria-label="Teams">
      <Column value="id" label="Id" rowHeader />
      <Column value="team" label="Team" filter="list" />
    </Table>
  );
}

describe("A blank value", () => {
  it("is named in the list filter", () => {
    render(<Teams />);
    fireEvent.click(screen.getByRole("button", { name: /filter/i }));
    expect(screen.getAllByRole("checkbox", { name: "Blank" })).toHaveLength(2);
  });

  it("is named in a group's header", () => {
    render(<Teams grouped />);
    expect(screen.getAllByRole("button", { name: /Blank/ })).toHaveLength(2);
  });
});
