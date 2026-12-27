// @vitest-environment jsdom
/* Only the surface in front answers Escape and a press outside: every pair of
   the overlays, in both orders, one written inside the other or beside it.
   jsdom sends no `cancel`, so the dialogs hear the synthetic Escape here. */

import { describe, expect, it } from "vitest";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Popover } from "../src/components/Popover/Popover";
import { Menu } from "../src/components/Menu/Menu";
import { ContextMenu } from "../src/components/ContextMenu/ContextMenu";
import { ConfirmDialog, Drawer, Modal } from "../src/components/Modal";
import { CommandPalette } from "../src/components/CommandPalette";
import { Button } from "../src/components/Button";

const DIALOGS = ["Modal", "Drawer", "ConfirmDialog", "CommandPalette"] as const;
const PANELS = ["Popover", "Menu", "ContextMenu"] as const;
const KINDS = [...DIALOGS, ...PANELS];
type Kind = (typeof KINDS)[number];
const isDialog = (kind: Kind) => (DIALOGS as readonly string[]).includes(kind);

/* A surface opened by its own button, so that the order of opening is the
   test's; `marker-<name>` stands while it is open. */
function Surface({ kind, name, children }: { kind: Kind; name: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  const body = (
    <>
      <button data-testid={`marker-${name}`}>in {name}</button>
      {children}
    </>
  );
  if (kind === "Menu") return <Menu trigger={<Button data-testid={`open-${name}`}>{name}</Button>}>{body}</Menu>;
  return (
    <>
      <button ref={anchorRef} data-testid={`open-${name}`} onClick={() => setOpen(true)}>
        {name}
      </button>
      {kind === "Popover" && (
        <Popover open={open} onOpenChange={setOpen} anchorRef={anchorRef} aria-label={name}>
          {body}
        </Popover>
      )}
      {kind === "ContextMenu" && (
        <ContextMenu open={open} onOpenChange={setOpen} position={{ x: 1, y: 1 }} aria-label={name}>
          {body}
        </ContextMenu>
      )}
      {kind === "Modal" && (
        <Modal open={open} onClose={close} aria-label={name}>
          {body}
        </Modal>
      )}
      {kind === "Drawer" && (
        <Drawer open={open} onClose={close} aria-label={name}>
          {body}
        </Drawer>
      )}
      {kind === "ConfirmDialog" && (
        <ConfirmDialog open={open} onClose={close} onConfirm={close} title={body} />
      )}
      {kind === "CommandPalette" && (
        <CommandPalette open={open} onClose={close} items={[]} data-testid={`palette-${name}`} />
      )}
    </>
  );
}

const marker = (kind: Kind, name: string) =>
  kind === "CommandPalette"
    ? (screen.queryByTestId(`palette-${name}`)?.querySelector("input") ?? null)
    : screen.queryByTestId(`marker-${name}`);

/* The palette takes no children: nothing can be written inside it. */
const cases = KINDS.flatMap((first) =>
  KINDS.flatMap((second) =>
    (["inside", "beside"] as const)
      .filter((place) => place === "beside" || first !== "CommandPalette")
      .map((place) => ({ first, second, place })),
  ),
);

function open({ first, second, place }: (typeof cases)[number]) {
  render(
    place === "inside" ? (
      <Surface kind={first} name="first">
        <Surface kind={second} name="second" />
      </Surface>
    ) : (
      <>
        <Surface kind={first} name="first" />
        <Surface kind={second} name="second" />
      </>
    ),
  );
  fireEvent.click(screen.getByTestId("open-first"));
  fireEvent.click(screen.getByTestId("open-second"));
  /* A panel beside an open dialog hangs from the page behind it: it opened
     later and still lies below. */
  const below = place === "beside" && isDialog(first) && !isDialog(second);
  const front = below ? { kind: first, name: "first" } : { kind: second, name: "second" };
  const back = below ? { kind: second, name: "second" } : { kind: first, name: "first" };
  expect(marker(front.kind, front.name)).not.toBeNull();
  expect(marker(back.kind, back.name)).not.toBeNull();
  return { front, back };
}

describe("overlays - Escape closes the one in front", () => {
  it.each(cases)("$first, then $second $place", (which) => {
    const { front, back } = open(which);
    fireEvent.keyDown(marker(front.kind, front.name)!, { key: "Escape" });
    expect(marker(front.kind, front.name)).toBeNull();
    expect(marker(back.kind, back.name)).not.toBeNull();
  });
});

/* Two panels without a dialog keep their own rule: a press outside both closes both. */
describe("overlays - a press outside closes the one in front", () => {
  it.each(cases.filter(({ first, second }) => isDialog(first) || isDialog(second)))("$first, then $second $place", (which) => {
    const { front, back } = open(which);
    const dialog = isDialog(front.kind) ? front : back;
    /* The backdrop of the dialog that is in front, or holds the panel that is. */
    fireEvent.mouseDown(marker(dialog.kind, dialog.name)!.closest("dialog")!);
    expect(marker(front.kind, front.name)).toBeNull();
    expect(marker(back.kind, back.name)).not.toBeNull();
  });
});
