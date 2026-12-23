// @vitest-environment jsdom
/* How many rows of the palette render when only the mark moves: the one it
   leaves and the one it reaches, not the whole list. Counted at `idPart`,
   which every row calls once per render. */

import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CommandPalette } from "../src/components/CommandPalette";
import { idPart } from "../src/lib/idPart";

vi.mock("../src/lib/idPart", async (original) => {
  const real = await original<typeof import("../src/lib/idPart")>();
  return { ...real, idPart: vi.fn(real.idPart) };
});

const ITEMS = Array.from({ length: 200 }, (_, i) => ({ id: `i${i}`, label: `Item ${i}` }));

it.each([["with onSelect", { onSelect: () => {} }], ["without onSelect", {}]])("renders the two rows an arrow key changes, %s", (_name, props) => {
  render(<CommandPalette open onClose={() => {}} items={ITEMS} restingItems={ITEMS} {...props} />);
  const field = screen.getByRole("combobox");
  vi.mocked(idPart).mockClear();
  fireEvent.keyDown(field, { key: "ArrowDown" });
  expect(field.getAttribute("aria-activedescendant")).toMatch(/i1$/);
  expect(vi.mocked(idPart).mock.calls.length).toBeLessThan(10);
});
