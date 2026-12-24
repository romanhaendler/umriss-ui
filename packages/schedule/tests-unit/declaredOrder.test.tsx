// @vitest-environment jsdom
/* Lanes, groups and layers stand in the order they are declared in, also after
   one is added in the middle or the list is sorted anew. */

import { StrictMode, useState, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { act, render } from "@testing-library/react";
import { useSchedule } from "../src";
import { SceneData } from "../src/sceneData";

let set: (ids: string[]) => void;
const capture = (next: typeof set) => {
  set = next;
};

function Plan({ initial, group }: { initial: string[]; group?: boolean }) {
  const { Schedule, Lane, LaneGroup } = useSchedule();
  const [ids, setIds] = useState(initial);
  capture(setIds);
  const lanes: ReactNode = ids.map((id) => <Lane key={id} id={id} label={id} />);
  return (
    <Schedule aria-label="Plan">
      {group === true ? <LaneGroup id="g" label="Hall">{lanes}</LaneGroup> : lanes}
      <Lane id="last" label="last" />
    </Schedule>
  );
}

/* A wrapper with state of its own: the Schedule does not render again. */
function Lanes({ Lane }: { Lane: ReturnType<typeof useSchedule>["Lane"] }) {
  const [ids, setIds] = useState(["a", "b"]);
  capture(setIds);
  return ids.map((id) => <Lane key={id} id={id} label={id} />);
}

function Wrapped() {
  const { Schedule, Lane } = useSchedule();
  return (
    <Schedule aria-label="Plan">
      <Lanes Lane={Lane} />
    </Schedule>
  );
}

const rows = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>("[data-schedule-headers] [data-row]")];
const names = (host: HTMLElement) => rows(host).map((row) => row.dataset.lane ?? row.dataset.group);
const change = (ids: string[]) => act(async () => set(ids));

describe("the declared order", () => {
  it("takes in a lane added in the middle", async () => {
    const { container } = render(<Plan initial={["a", "c"]} />);
    await change(["a", "b", "c"]);
    expect(names(container)).toEqual(["a", "b", "c", "last"]);
  });

  it("follows a list sorted anew", async () => {
    const { container } = render(<Plan initial={["a", "b", "c"]} />);
    await change(["c", "a", "b"]);
    expect(names(container)).toEqual(["c", "a", "b", "last"]);
  });

  it("opens a group once for a lane added to it, under one id", async () => {
    const { container } = render(<Plan initial={["a", "b"]} group />);
    await change(["a", "new", "b"]);
    expect(names(container)).toEqual(["g", "a", "new", "b", "last"]);
    const ids = rows(container).map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("takes in a lane added in the middle under Strict Mode, which mounts it twice", async () => {
    const { container } = render(<StrictMode><Plan initial={["a", "c"]} group /></StrictMode>);
    await change(["a", "b", "c"]);
    expect(names(container)).toEqual(["g", "a", "b", "c", "last"]);
  });

  it("follows a wrapper that sorts its lanes by itself", async () => {
    const { container } = render(<Wrapped />);
    await change(["new", "b", "a"]);
    expect(names(container)).toEqual(["new", "b", "a"]);
  });
});

describe("two commits before the order is taken", () => {
  it("leave each part in the plan once", async () => {
    const data = new SceneData(() => {});
    const [a, b] = ["a", "b"].map((id) => data.registerLane({ id, label: id }));
    for (let commit = 0; commit < 2; commit++) for (const id of [a!, b!]) data.declare(id);
    await Promise.resolve();
    data.rebuild();
    expect(data.lanes.map((lane) => lane.id)).toEqual(["a", "b"]);
  });
});
