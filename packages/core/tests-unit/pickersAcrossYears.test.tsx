// @vitest-environment jsdom
/* A span picked across a year's end: the running preview and the two time heads
   say the years, which "31/12" and "02/01" alone would not. */

import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DateRangePicker, DateTimeRangePicker } from "../src/components/DatePicker";

const toDecember2026 = () => {
  fireEvent.change(screen.getByRole("combobox", { name: "Year" }), { target: { value: "2026" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Month" }), { target: { value: "11" } });
};
const day = (name: string) => screen.getByLabelText(name);

describe.each([
  ["DateRangePicker", <DateRangePicker key="d" value={null} />],
  ["DateTimeRangePicker", <DateTimeRangePicker key="t" value={null} />],
])("%s", (_, picker) => {
  const hover = (end: string) => {
    render(picker);
    fireEvent.click(screen.getByRole("button", { name: /select/i }));
    toDecember2026();
    fireEvent.click(day("Thursday, 31 December 2026"));
    fireEvent.mouseEnter(day(end));
  };

  it("names both years in the preview of a span across a year's end", () => {
    hover("Saturday, 2 January 2027");
    expect(document.body.textContent).toContain("31/12/2026");
    expect(document.body.textContent).toContain("02/01/2027");
  });

  it("stays short within one year", () => {
    hover("Tuesday, 29 December 2026");
    expect(document.body.textContent).toContain("29/12");
    expect(document.body.textContent).not.toContain("29/12/2026");
  });
});

it("dates the two time heads of a DateTimeRangePicker with their years", () => {
  render(<DateTimeRangePicker value={{ from: new Date(2025, 6, 1, 8), to: new Date(2026, 6, 1, 8) }} />);
  fireEvent.click(screen.getByRole("button", { name: /01\/07/ }));
  const heads = [...document.body.querySelectorAll("[class*='timeDate']")].map((head) => head.textContent);
  expect(heads).toEqual(["01/07/2025", "01/07/2026"]);
});
