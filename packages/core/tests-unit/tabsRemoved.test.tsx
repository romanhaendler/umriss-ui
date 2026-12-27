// @vitest-environment jsdom
/* A tab that leaves while it holds the focus hands it to the one now in its
   place, never to the body. */

import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { Tab, TabList, Tabs } from "../src";

function Bar({ ids }: { ids: string[] }) {
  return (
    <Tabs value={ids[0]!}>
      <TabList aria-label="Lines">
        {ids.map((id) => (
          <Tab key={id} value={id}>
            {id}
          </Tab>
        ))}
      </TabList>
    </Tabs>
  );
}

const tab = (name: string) => screen.getByRole("tab", { name });

describe("Tabs when the focused tab is removed", () => {
  it.each([
    ["the next one", "b", ["a", "c"], "c"],
    ["the last one, at the end", "c", ["a", "b"], "b"],
  ])("focuses %s", async (_, focused, left, expected) => {
    const { rerender } = render(<Bar ids={["a", "b", "c"]} />);
    tab(focused).focus();
    rerender(<Bar ids={left} />);
    await waitFor(() => expect(document.activeElement).toBe(tab(expected)));
  });

  it("takes no focus that had left the list", async () => {
    const { rerender } = render(<Bar ids={["a", "b"]} />);
    tab("b").focus();
    tab("b").blur();
    await Promise.resolve();
    rerender(<Bar ids={["a"]} />);
    await new Promise((done) => setTimeout(done, 0));
    expect(document.activeElement).toBe(document.body);
  });
});
