// @vitest-environment jsdom
/* Splitter and tree at their edges: a share that is no number, and a focused
   node that leaves the data. */

import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { Button, Splitter, TreeView, useTree } from "../src";

afterEach(cleanup);

describe("Splitter", () => {
  it("shares the room in half for a value that is no number", () => {
    render(<Splitter value={Number.NaN}>{["a", "b"]}</Splitter>);
    expect(screen.getByRole("separator").getAttribute("aria-valuenow")).toBe("50");
  });
});

interface Node {
  id: string;
  kids?: Node[];
}
const reader = { key: (n: Node) => n.id, label: (n: Node) => n.id, children: (n: Node) => n.kids };

function Tree({ nodes }: { nodes: Node[] }) {
  const tree = useTree<Node, string>(nodes, { reader });
  return (
    <TreeView tree={tree} aria-label="T">
      {(entry) => entry.label}
    </TreeView>
  );
}

const nodes = (...ids: string[]) => ids.map((id) => ({ id }));

describe("TreeView", () => {
  it("gives the focus of a node that leaves to the one now in its place", async () => {
    const view = render(<Tree nodes={nodes("a", "b", "c")} />);
    act(() => screen.getByRole("treeitem", { name: "b" }).focus());
    await act(async () => view.rerender(<Tree nodes={nodes("a", "c")} />));
    expect(document.activeElement?.textContent).toBe("c");
  });

  it("leaves the focus alone once it went elsewhere on its own", async () => {
    const both = (ids: string[]) => (
      <>
        <Tree nodes={nodes(...ids)} />
        <Button>away</Button>
      </>
    );
    const view = render(both(["a", "b"]));
    act(() => screen.getByRole("treeitem", { name: "b" }).focus());
    await act(async () => screen.getByRole("button", { name: "away" }).focus());
    await act(async () => view.rerender(both(["a"])));
    expect(document.activeElement?.textContent).toBe("away");
  });
});
