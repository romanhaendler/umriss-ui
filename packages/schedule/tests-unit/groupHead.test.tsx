// @vitest-environment jsdom
/* The whole head of a group folds it; a control of the caller's inside the label keeps its click. */

import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { useSchedule } from "../src";

vi.stubGlobal("ResizeObserver", class { observe(): void {} unobserve(): void {} disconnect(): void {} });
afterEach(cleanup);

const pressed = vi.fn();

function Plan() {
  const { Schedule, Lane, LaneGroup } = useSchedule({ initialView: { domain: [0, 8 * 3_600_000] } });
  return (
    <Schedule aria-label="Plan">
      <LaneGroup id="hall" label={<>Hall <button onClick={pressed}>Call</button></>}>
        <Lane id="press" label="Press" />
      </LaneGroup>
    </Schedule>
  );
}

it("folds by a click anywhere on its head, and by the chevron once", () => {
  const { container } = render(
    <div tabIndex={-1}>
      <Plan />
    </div>,
  );
  const head = () => container.querySelector<HTMLElement>("[data-group]")!;
  const chevron = () => head().querySelector("button[aria-expanded]")!;
  fireEvent.click(head());
  expect(chevron().getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(head().querySelector("[data-lane-count]")!);
  expect(chevron().getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(chevron());
  expect(chevron().getAttribute("aria-expanded")).toBe("false");
});

it("leaves a caller's control its click and folds nothing", () => {
  const { container } = render(<Plan />);
  const head = container.querySelector<HTMLElement>("[data-group]")!;
  fireEvent.click([...head.querySelectorAll("button")].find((b) => b.textContent === "Call")!);
  expect(pressed).toHaveBeenCalledOnce();
  expect(head.querySelector("button[aria-expanded]")!.getAttribute("aria-expanded")).toBe("true");
});

it("folds while text is selected elsewhere on the page", () => {
  vi.spyOn(window, "getSelection").mockReturnValue({ toString: () => "a paragraph above" } as Selection);
  const { container } = render(<Plan />);
  const head = container.querySelector<HTMLElement>("[data-group]")!;
  fireEvent.click(head.querySelector("[data-lane-count]")!);
  expect(head.ownerDocument.querySelector("button[aria-expanded]")!.getAttribute("aria-expanded")).toBe("false");
  vi.restoreAllMocks();
});
