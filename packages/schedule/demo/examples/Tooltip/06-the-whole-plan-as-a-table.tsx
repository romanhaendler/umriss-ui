import { useSchedule } from "../../../src";
import type { Subtask, Task } from "../../../src";

export const title = "The whole plan as a table";

export const lead =
  "What the plot only draws, the table says in words: the lane groups, what a subtask follows and with which lag, how it is drawn and how far it is, the present moment, the selected order and the lane with nothing on it. A column appears only where a row in view needs it. Press Show data.";

const at = (hours: number, minutes = 0) => new Date(2026, 2, 17, hours, minutes).getTime();

const ORDERS: readonly Task[] = [
  { id: "o-1", name: "Order 4711", color: "light-dark(#2563eb, #6b9bff)" },
  { id: "o-2", name: "Order 4712", color: "light-dark(#c2410c, #f08a52)" },
];

const STEPS: readonly Subtask[] = [
  { id: "cut", task: "o-1", lane: "saw", from: at(7), to: at(9), name: "Cutting", appearance: ["fixed"], progress: 1 },
  { id: "weld", task: "o-1", lane: "weld", from: at(10), to: at(12), name: "Welding", progress: 0.25 },
  { id: "frame", task: "o-2", lane: "weld", from: at(12, 30), to: at(14), name: "Frames", appearance: ["provisional"] },
  { id: "coat", task: "o-1", lane: "booth", from: at(14, 30), to: at(16), name: "Coating", appearance: ["provisional", "open"] },
];

export default function WholePlanAsTable() {
  const { Schedule, Lane, LaneGroup, Subtasks, Dependencies, BlockedTimes, Milestones, DataTable } = useSchedule({
    initialView: { domain: [at(6), at(17)] },
  });
  return (
    <Schedule aria-label="One day in two halls, as a plan and as a table" height={340} now={at(10, 30)} selectedTask="o-1">
      <LaneGroup id="metal" label="Metal hall">
        <Lane id="saw" label="Saw" />
        <Lane id="weld" label="Welding cell" />
      </LaneGroup>
      <LaneGroup id="paint" label="Paint hall">
        <Lane id="booth" label="Booth" />
        <Lane id="oven" label="Oven" />
      </LaneGroup>
      <Subtasks data={STEPS} tasks={ORDERS} />
      <Dependencies
        data={[
          { id: "a", predecessor: "cut", successor: "weld", lag: 30 * 60_000 },
          { id: "b", predecessor: "weld", successor: "coat", lag: 0 },
          { id: "c", predecessor: "frame", successor: "coat", lag: 15 * 60_000 },
        ]}
      />
      <BlockedTimes data={[{ id: "service", lane: "booth", from: at(8), to: at(11), label: "Filter change" }]} />
      <Milestones data={[{ id: "ship", lane: "booth", at: at(16, 30), label: "Shipment" }]} />
      <DataTable />
    </Schedule>
  );
}
