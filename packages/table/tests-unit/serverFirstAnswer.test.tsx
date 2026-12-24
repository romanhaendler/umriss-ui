// @vitest-environment jsdom
/* A page named before the first answer of a server: what is asked for, and
   where the pager stands once the answer is in - for an application that says
   `loading`, for one that hands back `answers`, and for one that says neither. */

import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { Pagination, Search, useTable } from "../src";
import type { Table, TableRequest, TableView } from "../src";

interface Row {
  id: string;
}
type Says = "loading" | "answers" | "neither";

let asked: TableRequest[] = [];
let current: Table<Row> | null = null;
/** The answer to the last request, or its failure. */
let answer: (total: number) => void = () => {};
let fail: () => void = () => {};
const capture = (t: Table<Row>, a: typeof answer, f: typeof fail) => {
  current = t;
  answer = a;
  fail = f;
};

function Server({ says, start, placeholder }: { says: Says; start?: TableView; placeholder?: TableRequest }) {
  const [data, setData] = useState<{ rows: Row[]; total: number; answers?: TableRequest; error?: string }>({ rows: [], total: 0, answers: placeholder });
  const [loading, setLoading] = useState(true);
  const t = useTable(data.rows, {
    rowKey: (r) => r.id,
    pageSize: 10,
    server: true,
    rowCount: data.total,
    initialView: start,
    onRequest: (request) => {
      asked.push(request);
      setLoading(true);
      setData((now) => ({ ...now, error: undefined }));
    },
    error: data.error,
    ...(says === "answers" ? { answers: data.answers } : {}),
  });
  const last = () => asked[asked.length - 1]!;
  capture(
    t,
    (total) => {
      const from = (last().page - 1) * 10;
      setData({ rows: Array.from({ length: Math.max(0, Math.min(10, total - from)) }, (_, i) => ({ id: `r${from + i}` })), total, answers: last() });
      setLoading(false);
    },
    () => {
      setData({ rows: [], total: 0, answers: last(), error: "The server is away." });
      setLoading(false);
    },
  );
  return (
    <t.Table aria-label="Orders" loading={says === "loading" ? loading : undefined}>
      <Search aria-label="Search" />
      <t.Column value="id" label="Id" rowHeader />
      <Pagination />
    </t.Table>
  );
}

const pages = () => asked.map((r) => r.page);
const type = (value: string) => {
  const field = screen.getByLabelText("Search");
  fireEvent.change(field, { target: { value } });
  fireEvent.keyDown(field, { key: "Enter" });
};

beforeEach(() => {
  asked = [];
});

describe.each(["loading", "answers"] as const)("setView to a page before the first answer, with `%s`", (says) => {
  it("asks for that page once", () => {
    render(<Server says={says} />);
    act(() => current!.setView({ page: 8 }));
    act(() => answer(95));
    expect(pages()).toEqual([1, 8]);
    expect(screen.getByText("Page 8 of 10")).toBeTruthy();
  });

  it("falls back to page 1 for an answer of no rows", () => {
    render(<Server says={says} />);
    act(() => current!.setView({ page: 8 }));
    act(() => answer(0));
    expect(pages()).toEqual([1, 8, 1]);
    act(() => answer(0));
    expect(pages()).toEqual([1, 8, 1]);
    expect(screen.getByText("Page 1 of 1")).toBeTruthy();
  });

  it("falls back to the last page for a page past the end", () => {
    render(<Server says={says} />);
    act(() => current!.setView({ page: 30 }));
    act(() => answer(95));
    act(() => answer(95));
    expect(pages()).toEqual([1, 30, 10]);
    expect(screen.getByText("Page 10 of 10")).toBeTruthy();
  });

  it("asks for the first page of a search typed meanwhile", () => {
    render(<Server says={says} />);
    act(() => current!.setView({ page: 8 }));
    type("r");
    act(() => answer(95));
    expect(asked.map((r) => [r.search, r.page])).toEqual([["", 1], ["", 8], ["r", 1]]);
    expect(screen.getByText("Page 1 of 10")).toBeTruthy();
  });

  it("falls back for the page of a view handed in, too", () => {
    render(<Server says={says} start={{ page: 8 }} />);
    act(() => answer(0));
    act(() => answer(0));
    expect(pages()).toEqual([8, 1]);
    expect(screen.getByText("Page 1 of 1")).toBeTruthy();
  });

  it("takes a failure for no answer: the page stays asked for", () => {
    render(<Server says={says} start={{ page: 8 }} />);
    act(() => fail());
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    act(() => answer(95));
    expect(pages()).toEqual([8, 8]);
    expect(screen.getByText("Page 8 of 10")).toBeTruthy();
  });
});

describe("setView to a page before the first answer, with neither", () => {
  /* Nothing tells the table that the first request is still out: it takes the total of 0 at its word. */
  it("ends on that page, though page 1 is asked for once more in between", () => {
    render(<Server says="neither" />);
    act(() => current!.setView({ page: 8 }));
    act(() => answer(95));
    act(() => answer(95));
    expect(pages()).toEqual([1, 8, 1, 8]);
    expect(screen.getByText("Page 8 of 10")).toBeTruthy();
  });

  it("stands on page 1 for an answer of no rows", () => {
    render(<Server says="neither" />);
    act(() => current!.setView({ page: 8 }));
    act(() => answer(0));
    expect(screen.getByText("Page 1 of 1")).toBeTruthy();
  });
});

it("takes the `answers` of the first render for the placeholder it is, though it names the page asked for", () => {
  const { unmount } = render(<Server says="answers" start={{ page: 8 }} />);
  const placeholder = asked[0]!;
  unmount();
  asked = [];
  render(<Server says="answers" start={{ page: 8 }} placeholder={{ ...placeholder }} />);
  act(() => answer(95));
  expect(pages()).toEqual([8]);
  expect(screen.getByText("Page 8 of 10")).toBeTruthy();
});
