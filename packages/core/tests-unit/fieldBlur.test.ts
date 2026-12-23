// @vitest-environment jsdom
/* The panel a field names by its id is found in the field's shadow root, and in the page where a
   portal leads there; a field taken out of the page asks nobody and does not throw. */

import { expect, it, vi } from "vitest";
import type { FocusEvent } from "react";
import { fieldBlur } from "../src/lib/fieldBlur";

function blurInto(field: HTMLElement, relatedTarget: Element | null) {
  const onBlur = vi.fn();
  fieldBlur({ currentTarget: field, relatedTarget } as unknown as FocusEvent<HTMLElement>, onBlur, "panel");
  return onBlur;
}

function panelIn(root: Node) {
  const panel = document.createElement("div");
  panel.id = "panel";
  return root.appendChild(panel).appendChild(document.createElement("button"));
}

it("a move into the field's panel is no blur, wherever the panel stands", () => {
  const shadow = document.body.appendChild(document.createElement("div")).attachShadow({ mode: "open" });
  const field = shadow.appendChild(document.createElement("div"));
  const inPage = panelIn(document.body);
  expect(blurInto(field, inPage)).not.toHaveBeenCalled();
  expect(blurInto(field, panelIn(shadow))).not.toHaveBeenCalled();
  expect(blurInto(field, document.body)).toHaveBeenCalledOnce();
});

it("a field out of the page reports its blur", () => {
  expect(blurInto(document.createElement("div"), document.body)).toHaveBeenCalledOnce();
});
