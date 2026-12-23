import { useSchedule } from "../../../src";
import type { Subtask, Task } from "../../../src";

export const title = "Text takes the free part of its bar";

export const lead = "A bar's text ends where a bar drawn over it or a milestone begins, or starts after it where that is the first room wide enough to read.";

const at = (hours: number, minutes = 0) => new Date(2026, 2, 17, hours, minutes).getTime();

const PEOPLE = [
  { id: "arjun", label: "Arjun Mehta" },
  { id: "chloe", label: "Chloe Durand" },
  { id: "eva", label: "Eva Novak" },
];

const PROJECTS: readonly Task[] = [
  { id: "portal", name: "Member portal", color: "light-dark(#2563eb, #6b9bff)" },
  { id: "shop", name: "Online shop relaunch", color: "light-dark(#7c3aed, #a98bfa)" },
];

const WORK: readonly Subtask[] = [
  { id: "w-201", task: "portal", lane: "arjun", from: at(8), to: at(12), name: "Profile page, account settings and notification preferences" },
  { id: "w-202", task: "shop", lane: "arjun", from: at(10, 30), to: at(14), name: "Basket keeps items" },
  { id: "w-203", task: "shop", lane: "chloe", from: at(9), to: at(15), name: "Checkout with saved addresses and printed gift cards" },
  { id: "w-204", task: "portal", lane: "eva", from: at(8, 30), to: at(14), name: "Test plan review" },
];

export default function LabelsAndMarks() {
  const { Schedule, Lane, Subtasks, Milestones } = useSchedule({ initialView: { domain: [at(7), at(16)] } });
  return (
    <Schedule aria-label="Tuesday, 17 March, with a double booking and two milestones" height={196} barLabel={(subtask) => subtask.name ?? subtask.id}>
      {PEOPLE.map((person) => (
        <Lane key={person.id} id={person.id} label={person.label} />
      ))}
      <Subtasks data={WORK} tasks={PROJECTS} />
      <Milestones
        data={[
          { id: "approved", lane: "chloe", at: at(12), label: "Design approved" },
          { id: "handover", lane: "eva", at: at(8, 45), label: "Handover" },
        ]}
      />
    </Schedule>
  );
}
