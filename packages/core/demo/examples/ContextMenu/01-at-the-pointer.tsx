import { useState } from "react";
import { ContextMenu, MenuItem, MenuSeparator, Stack, Text, useContextMenuTrigger } from "../../../src";

export const title = "Open it at the pointer";
export const lead = "Spread `useContextMenuTrigger` on the target and keep the point it gives you as `position`: it opens on a right-click, the context-menu key and a long press with a finger, which is the only way on iOS. `aria-label` names what the menu acts on.";

export default function AtThePointer() {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [last, setLast] = useState("-");

  const trigger = useContextMenuTrigger(setAt);

  return (
    <Stack gap={3} align="flex-start">
      <div
        {...trigger}
        style={{
          ...trigger.style,
          width: "100%",
          maxWidth: 320,
          height: 120,
          display: "grid",
          /* A column no wider than the box, so that the words break in it. */
          gridTemplateColumns: "minmax(0, 1fr)",
          placeItems: "center",
          border: "1px dashed var(--u-edge-color-strong)",
          borderRadius: "var(--u-radius-md)",
        }}
      >
        <Text size="sm" tone="muted">
          Right-click or hold anywhere in here
        </Text>
      </div>
      <ContextMenu
        open={at !== null}
        position={at ?? { x: 0, y: 0 }}
        onOpenChange={(open) => {
          if (!open) setAt(null);
        }}
        aria-label="Actions for the surface"
      >
        <MenuItem onSelect={() => setLast("Split")}>Split here</MenuItem>
        <MenuItem onSelect={() => setLast("Note added")}>Add a note</MenuItem>
        <MenuSeparator />
        <MenuItem tone="danger" onSelect={() => setLast("Removed")}>
          Remove
        </MenuItem>
      </ContextMenu>
      <Text size="xs" tone="muted">
        Last: {last}
      </Text>
    </Stack>
  );
}
