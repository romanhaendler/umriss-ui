/* The fixture of features-drawing.spec.ts: plans no example of the demo has, one per `?case=`. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { LanguageProvider } from "@umriss-ui/core";
import { GERMAN_FORMATS, GERMAN_WORDING } from "@umriss-ui/core/wording/de";
import { useSchedule, type BlockedTime, type Dependency, type Milestone, type ScheduleProps, type Subtask } from "../../src";

const query = new URLSearchParams(location.search);
const at = (hour: number, minute = 0) => new Date(2026, 2, 17, hour, minute).getTime();
const DAY = 86_400_000;
const work = (id: string, lane: string, from: number, to: number, more: Partial<Subtask> = {}): Subtask => ({ id, task: "o", lane, from, to, name: id, ...more });

interface Case {
  lanes?: string[];
  domain?: [number, number];
  data?: Subtask[];
  blocked?: BlockedTime[];
  dependencies?: Dependency[];
  milestones?: Milestone[];
  props?: Partial<ScheduleProps>;
}

const CASES: Record<string, Case> = {
  /* Three bars in a chain, each over the one before. */
  chain: { data: [work("Alpha order one", "press", at(7), at(10)), work("Bravo order two", "press", at(9), at(13)), work("Charlie order three", "press", at(11), at(15))] },
  hours: { domain: [at(6), at(14)], props: { zoomLimits: { min: 3_600_000, max: 4000 * DAY } }, data: [work("a", "press", at(8), at(9))] },
  months: { domain: [at(0), at(0) + 270 * DAY], props: { zoomLimits: { min: 3_600_000, max: 4000 * DAY } } },
  weeks: { domain: [at(0), at(0) + 28 * DAY], props: { zoomLimits: { min: 3_600_000, max: 4000 * DAY } }, data: [work("a", "press", at(8), at(8) + 3 * DAY)] },
  ghost: {
    lanes: ["press", "saw"],
    domain: [at(0), at(0) + 2 * DAY],
    data: [work("Cut", "saw", at(2), at(8)), work("Paint", "press", at(20), at(22))],
    dependencies: [{ id: "d", from: "Paint", to: "Cut", lag: 0 }],
    props: { intents: ["move", "lane"], snap: false },
  },
  marks: {
    lanes: ["press", "saw", "paint", "dry"],
    data: [
      work("Cut", "press", at(7), at(9), { progress: 0.4 }),
      work("Weld", "saw", at(10), at(12)),
      work("Back", "paint", at(8), at(10)),
      work("Selected", "dry", at(8), at(11), { task: "p" }),
      work("Covering", "dry", at(9, 30), at(13)),
    ],
    blocked: [
      { id: "b1", lane: "paint", from: at(11), to: at(12) },
      { id: "b2", lane: "paint", from: at(12), to: at(13) },
      { id: "b3", lane: "saw", from: at(7), to: at(7, 1) },
    ],
    dependencies: [
      { id: "d1", from: "Cut", to: "Weld", lag: 0 },
      { id: "d2", from: "Weld", to: "Back", lag: 0 },
    ],
    milestones: [{ id: "m", lane: "saw", at: at(13), label: "Ship" }],
    props: { now: at(9, 30), selectedTask: "p" },
  },
  crowd: {
    domain: [at(6), at(14)],
    data: ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map((id) => work(`Order ${id} with a rather long name`, "press", at(8), at(12))),
    blocked: [{ id: "x", lane: "press", from: at(8), to: at(9), label: "Maintenance" }],
  },
  empty: { lanes: ["press", "saw"] },
};

const chosen = CASES[query.get("case") ?? "marks"]!;

function Plan() {
  /* `?hours=` sets the span around the centre `?days=` after noon of the plan's day. */
  const centre = at(12) + Number(query.get("days") ?? 0) * DAY;
  const half = (Number(query.get("hours")) * 3_600_000) / 2;
  const domain: [number, number] = half ? [centre - half, centre + half] : (chosen.domain ?? [at(6), at(16)]);
  const { Schedule, Lane, Subtasks, Dependencies, BlockedTimes, Milestones, DataTable } = useSchedule({ initialView: { domain } });
  return (
    <Schedule aria-label="Plan" height={320} barLabel={(subtask) => subtask.name ?? subtask.id} {...chosen.props}>
      {(chosen.lanes ?? ["press"]).map((lane) => (
        <Lane key={lane} id={lane} label={lane} />
      ))}
      <Subtasks data={chosen.data ?? []} tasks={[{ id: "o", color: "#0f766e", name: "Order" }, { id: "p", color: "#2563eb", name: "Other" }]} />
      <Dependencies data={chosen.dependencies ?? []} />
      <BlockedTimes data={chosen.blocked ?? []} />
      <Milestones data={chosen.milestones ?? []} />
      <DataTable />
    </Schedule>
  );
}

document.documentElement.style.colorScheme = "light dark";
const formats = query.has("de") ? GERMAN_FORMATS : query.has("tz") ? { locale: "en-GB", timeZone: query.get("tz")! } : undefined;
createRoot(document.getElementById("root")!).render(
  <LanguageProvider {...(query.has("de") ? { wording: GERMAN_WORDING } : {})} {...(formats ? { formats } : {})}>
    <Plan />
  </LanguageProvider>,
);
