// @vitest-environment jsdom
/* From 10^15 on a figure is written with an exponent. */
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Calculation, Given, Product } from "../src";

describe("a huge number", () => {
  it("is written with an exponent", () => {
    const { container } = render(
      <Calculation aria-label="a">
        <Product label="Total">
          <Given label="A" value={1e200} />
          <Given label="B" value={2} />
        </Product>
      </Calculation>,
    );
    expect(container.textContent).toContain("2E200");
    expect(container.textContent).not.toContain("000,000");
  });
});
