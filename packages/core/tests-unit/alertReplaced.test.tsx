// @vitest-environment jsdom
/* A dismissed alert whose place a button takes: the focus goes to that button,
   not past it. */

import { expect, it, vi } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Alert } from "../src/components/Alert";

function Page({ first }: { first: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <div>
      {first && <button type="button">Before</button>}
      <div>{open ? <Alert onDismiss={() => setOpen(false)}>News</Alert> : <button type="button">Show again</button>}</div>
      <button type="button">After</button>
    </div>
  );
}

it.each([true, false])("moves to what took the alert's place (a stop before it: %s)", async (first) => {
  render(<Page first={first} />);
  const close = screen.getByRole("button", { name: "Close message" });
  close.focus();
  fireEvent.click(close);
  await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Show again" })));
});
