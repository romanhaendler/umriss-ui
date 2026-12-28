// @vitest-environment jsdom
/* The last removable tag of a group that stays: with no tab stop before the
   group, the one after it takes the focus. */

import { expect, it, vi } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Tag, TagGroup } from "../src/components/Tag";

function Page() {
  const [there, setThere] = useState(true);
  return (
    <>
      <TagGroup aria-label="Areas">
        {there && <Tag onRemove={() => setThere(false)}>Backend</Tag>}
        <Tag>Lead</Tag>
      </TagGroup>
      <button type="button">Next</button>
    </>
  );
}

it("moves to the stop after the group where none stands before it", async () => {
  /* jsdom has no layout: every element counts as visible for the walk. */
  render(<Page />);
  const tag = screen.getByText("Backend").closest<HTMLElement>("[data-tag]")!;
  tag.focus();
  fireEvent.keyDown(tag, { key: "Delete" });
  await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Next" })));
});
