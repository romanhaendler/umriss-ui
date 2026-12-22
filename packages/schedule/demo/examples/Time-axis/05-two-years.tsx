import { useSchedule } from "../../../src";
import type { Subtask, Task } from "../../../src";

export const title = "See two years at a glance";

export const lead = "Contracts and their terms by department: with `zoomLimits` widened, the axis goes on to months, quarters and years.";

const day = (year: number, month: number, date = 1) => new Date(year, month - 1, date).getTime();

const KINDS: Task[] = [
  { id: "running", name: "Running contract", color: "light-dark(#2563eb, #6b9bff)" },
  { id: "planned", name: "Planned renewal", color: "light-dark(#0d9488, #3cc7b8)" },
];

const contract = (id: string, lane: string, task: "running" | "planned", from: number, to: number): Subtask => ({ id, task, lane, from, to });

const TERMS: Subtask[] = [
  contract("office", "facilities", "running", day(2024, 7), day(2026, 7)),
  contract("office-next", "facilities", "planned", day(2026, 7), day(2028, 1)),
  contract("cleaning", "cleaning", "running", day(2025, 3), day(2026, 3)),
  contract("cleaning-next", "cleaning", "planned", day(2026, 3), day(2027, 3)),
  contract("hosting", "hosting", "running", day(2025, 1), day(2026, 1)),
  contract("hosting-next", "hosting", "planned", day(2026, 2), day(2028, 1)),
  contract("licences", "licences", "running", day(2024, 11), day(2025, 11)),
  contract("licences-next", "licences", "planned", day(2026, 1), day(2027, 1)),
  contract("payroll", "payroll", "running", day(2025, 4), day(2027, 4)),
  contract("recruiting", "recruiting", "running", day(2025, 6), day(2026, 1)),
];

const TWO_YEARS: readonly [number, number] = [day(2025, 1), day(2027, 1)];

export default function TwoYears() {
  const { Schedule, Lane, LaneGroup, Subtasks } = useSchedule({ initialView: { domain: TWO_YEARS } });
  return (
    <Schedule
      aria-label="Contracts by department, 2025 and 2026"
      height={420}
      zoomLimits={{ min: 24 * 3_600_000, max: 5 * 365 * 24 * 3_600_000 }}
      now={day(2026, 2, 16)}
    >
      <LaneGroup id="facility" label="Facilities">
        <Lane id="facilities" label="Office lease" />
        <Lane id="cleaning" label="Cleaning" />
      </LaneGroup>
      <LaneGroup id="it" label="IT">
        <Lane id="hosting" label="Hosting" />
        <Lane id="licences" label="Licences" />
      </LaneGroup>
      <LaneGroup id="people" label="People">
        <Lane id="payroll" label="Payroll" />
        <Lane id="recruiting" label="Recruiting" />
      </LaneGroup>
      <Subtasks data={TERMS} tasks={KINDS} />
    </Schedule>
  );
}
