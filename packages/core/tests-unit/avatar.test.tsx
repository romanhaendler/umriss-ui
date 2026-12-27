// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { Avatar } from "../src";

describe("Avatar", () => {
  it("is named by the name and shows the first letters of the first and last word", () => {
    const { getByRole } = render(<Avatar name="Ada King Lovelace" />);
    expect(getByRole("img", { name: "Ada King Lovelace" }).textContent).toBe("AL");
  });

  it("gives one letter for one word, and takes the initials it is given", () => {
    expect(render(<Avatar name="platform" />).container.textContent).toBe("P");
    expect(render(<Avatar name="Ada Lovelace" initials="AK" />).container.textContent).toBe("AK");
  });

  it("takes whole characters, skips punctuation and shows two at most", () => {
    const shown = (name: string, initials?: string) => render(<Avatar name={name} initials={initials} />).container.textContent;
    expect(shown("👩‍🚀 Astro")).toBe("👩‍🚀A");
    expect(shown("🇩🇪 Team")).toBe("🇩🇪T");
    expect(shown("ß ß")).toBe("SS");
    expect(shown("(Team) Alpha")).toBe("TA");
    expect(shown("Nina - Night shift")).toBe("NS");
    expect(shown("Team -")).toBe("T");
    expect(shown("x", "ABCD")).toBe("AB");
  });

  it("shows the picture, and the initials when it fails", () => {
    const { container, getByRole } = render(<Avatar name="Ada Lovelace" src="/missing.png" />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("/missing.png");
    fireEvent.error(img);
    expect(container.querySelector("img")).toBeNull();
    expect(getByRole("img").textContent).toBe("AL");
  });
});
