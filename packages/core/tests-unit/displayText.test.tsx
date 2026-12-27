// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { Alert, Avatar, Card, CardBody, CardHeader, Divider, Grid, Link, Skeleton, Tag, UmrissProvider } from "../src";
import { Popover } from "../src/components/Popover";
import { useUmriss } from "../src/lib/provider";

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

describe("Links, grids, skeletons and nested providers", () => {
  it("passes a blob address only to be downloaded, and draws a link without an address as text", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <>
        <Link href="blob:http://localhost/1" download="orders.csv">
          file
        </Link>
        <Link href="blob:http://localhost/1">no download</Link>
        <Link>nowhere</Link>
      </>,
    );
    expect(screen.getByText("file").getAttribute("href")).toBe("blob:http://localhost/1");
    expect(screen.getByText("file").getAttribute("download")).toBe("orders.csv");
    for (const text of ["no download", "nowhere"]) {
      expect(screen.getByText(text).hasAttribute("href")).toBe(false);
      expect(screen.getByText(text).className).toBe("");
    }
  });

  it("warns of a grid that would silently stand in one column", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Grid minItemWidth="200" />);
    render(<Grid columns={1.5} />);
    render(<Grid columns={[]} />);
    render(<Grid minItemWidth="200px" />);
    expect(warn.mock.calls.map(([message]) => String(message))).toEqual([
      expect.stringContaining('say "200px"'),
      expect.stringContaining("whole number"),
    ]);
    warn.mockRestore();
  });

  it("gives a circular skeleton both measures from one", () => {
    const { container } = render(
      <>
        <Skeleton circle width={32} />
        <Skeleton circle height="2rem" />
      </>,
    );
    const [first, second] = [...container.children] as HTMLElement[];
    expect([first!.style.width, first!.style.height]).toEqual(["32px", "32px"]);
    expect([second!.style.width, second!.style.height]).toEqual(["2rem", "2rem"]);
  });

  it("a nested provider keeps what it does not name; null names no portal target", () => {
    const seen: { config?: ReturnType<typeof useUmriss> } = {};
    function Read() {
      // eslint-disable-next-line react-hooks/immutability
      seen.config = useUmriss();
      return null;
    }
    const target = () => document.body;
    render(
      <UmrissProvider density="compact" portalTarget={target} toast={{ duration: 9, limit: 1 }}>
        <UmrissProvider toast={{ limit: 2 }}>
          <Read />
        </UmrissProvider>
      </UmrissProvider>,
    );
    expect(seen.config).toEqual({ density: "compact", portalTarget: target, toast: { duration: 9, limit: 2 } });
    cleanup();
    render(
      <UmrissProvider portalTarget={target}>
        <UmrissProvider portalTarget={null} density="regular">
          <Read />
        </UmrissProvider>
      </UmrissProvider>,
    );
    expect(seen.config).toEqual({ density: "regular", portalTarget: null, toast: {} });
  });

  it("an overlay under a nested provider opens in the outer one's target", () => {
    const target = document.body.appendChild(document.createElement("div"));
    function Sample() {
      const anchor = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={anchor} type="button">
            anchor
          </button>
          <Popover open onOpenChange={() => {}} anchorRef={anchor} id="p">
            <span data-content>Content</span>
          </Popover>
        </>
      );
    }
    render(
      <UmrissProvider portalTarget={target}>
        <UmrissProvider language={{}}>
          <Sample />
        </UmrissProvider>
      </UmrissProvider>,
    );
    expect(target.querySelector("[data-content]")).toBeTruthy();
    target.remove();
  });
});
