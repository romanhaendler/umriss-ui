// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { Alert, Avatar, Card, CardBody, CardHeader, Divider, Link, Tag } from "../src";

afterEach(cleanup);

function Dismissed({ after = true }: { after?: boolean }) {
  const [shown, show] = useState(true);
  return (
    <>
      <button type="button">before</button>
      {shown && (
        <Alert title="Gone" onDismiss={() => show(false)}>
          <button type="button">inside</button>
        </Alert>
      )}
      {after && <button type="button">after</button>}
    </>
  );
}

describe("Text components", () => {
  it("an alert whose cross was used hands the focus to the next stop, else the one before", async () => {
    for (const [after, expected] of [[true, "after"], [false, "before"]] as const) {
      render(<Dismissed after={after} />);
      const cross = screen.getByRole("button", { name: "Close message" });
      cross.focus();
      await act(async () => fireEvent.click(cross));
      expect(document.activeElement?.textContent).toBe(expected);
      cleanup();
    }
  });

  it("an alert's title of 0 is drawn as a title", () => {
    const { container } = render(<Alert title={0} />);
    expect(container.querySelector("p")?.textContent).toBe("0");
  });

  it("an avatar with an empty address shows its initials", () => {
    const { container } = render(<Avatar name="Ada Lovelace" src="" />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("AL");
  });

  it("a collapsible card's key is named with the title and controls every body", () => {
    render(
      <Card collapsible>
        <CardHeader title="Orders" />
        <CardBody>One</CardBody>
        <CardBody id="mine">Two</CardBody>
      </Card>,
    );
    const key = screen.getByRole("button", { name: "Hide Orders" });
    const ids = key.getAttribute("aria-controls")!.split(" ");
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual(["One", "Two"]);
    expect(ids[1]).toBe("mine");
  });

  it("a removable tag's focus stop is named by its label and says its key", () => {
    render(<Tag onRemove={() => {}}>Berlin</Tag>);
    const stop = screen.getByRole("group", { name: "Berlin" });
    expect(stop.getAttribute("aria-keyshortcuts")).toBe("Delete");
    expect(stop.tabIndex).toBe(0);
  });

  it("a tag without a cross gets no role", () => {
    const { container } = render(<Tag>Berlin</Tag>);
    expect(container.firstElementChild!.hasAttribute("role")).toBe(false);
  });

  it("the second click of a double click on a cross removes nothing", () => {
    const remove = vi.fn();
    render(<Tag onRemove={remove}>Berlin</Tag>);
    const cross = screen.getByRole("button", { name: /Berlin/ });
    fireEvent.click(cross, { detail: 1 });
    fireEvent.click(cross, { detail: 2 });
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("a link without a size takes that of its text", () => {
    render(
      <>
        <Link href="/a">plain</Link>
        <Link href="/a" size="sm">
          small
        </Link>
      </>,
    );
    expect(screen.getByText("plain").className).not.toMatch(/size-/);
    expect(screen.getByText("small").className).toMatch(/size-sm/);
  });

  it("a divider with nothing for a label is a plain line", () => {
    for (const label of [null, false, ""]) {
      render(<Divider label={label} />);
      expect(screen.queryByRole("separator")).toBeNull();
      cleanup();
    }
  });
});
