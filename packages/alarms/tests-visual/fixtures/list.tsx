/* The fixture of features-rooms.spec.ts: an operable alarm list with the data that is hard on it -
   a short and a long name, badges, a shelve that ends another day, all four priorities.
   `?pane=230` puts it in a box of that height, `?de` speaks German, `?reason` asks why on shelving,
   `?flood` shows nine alerts of one chattering type with a long name. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { LanguageProvider } from "@umriss-ui/core";
import { GERMAN_WORDING } from "@umriss-ui/core/wording/de";
import { useTableSelection } from "@umriss-ui/table";
import { AlarmList, alarmModel } from "../../src";
import type { Alarm, AlarmType } from "../../src";

const query = new URLSearchParams(location.search);
const pane = Number(query.get("pane") ?? 0);
const flood = query.has("flood");
const MIN = 60_000;
const NOW = new Date(2026, 2, 17, 10, 30).getTime();

const TYPES: AlarmType[] = [
  { id: "door", label: "Door", priority: "critical" },
  { id: "spindle", label: "Coolant level low on the main spindle", priority: "high" },
  { id: "queue", label: "Webhooks · queue older than 5 min", priority: "medium" },
  { id: "disk", label: "Image service · disk 85 % full", priority: "low" },
  { id: "retry", label: "Notifications · sends retrying", priority: "low" },
];
const ALARMS: Alarm[] = flood
  ? Array.from({ length: 9 }, (_, i) => ({ id: `n-${i}`, type: "retry", lifecycle: "active-unacknowledged" as const, raised: NOW - (4 + i) * MIN }))
  : [
      { id: "a1", type: "door", lifecycle: "active-unacknowledged", raised: NOW - 20 * MIN },
      { id: "a2", type: "spindle", lifecycle: "active-unacknowledged", raised: NOW - 18 * MIN },
      { id: "a3", type: "queue", lifecycle: "active-unacknowledged", raised: NOW - 15 * MIN, availability: "snoozed", snooze: { until: NOW + 26 * 60 * MIN, by: "Jonas Keller" } },
      { id: "a4", type: "disk", lifecycle: "resolved-unacknowledged", raised: NOW - 300 * MIN, resolved: NOW - 200 * MIN },
      { id: "a5", type: "retry", lifecycle: "active-acknowledged", raised: NOW - 100 * MIN, acknowledgedAt: NOW - 90 * MIN },
      { id: "a6", type: "retry", lifecycle: "resolved-acknowledged", raised: NOW - 400 * MIN, resolved: NOW - 390 * MIN, acknowledgedAt: NOW - 380 * MIN },
    ];
const view = alarmModel({
  alarms: ALARMS,
  types: TYPES,
  asOf: NOW,
  ...(flood && { chatter: { windowMs: 12 * 60 * MIN, atLeast: 5 }, flood: { windowMs: 15 * MIN, atLeast: 8 } }),
});

function List() {
  const selection = useTableSelection(view.filtered.map((row) => row.id));
  return (
    <AlarmList
      view={view}
      selection={flood ? undefined : selection}
      snoozeDurations={[15 * MIN, 60 * MIN]}
      snoozeReason={query.has("reason") ? "required" : undefined}
      onAcknowledge={() => {}}
      onSnooze={flood ? undefined : () => {}}
      onUnsnooze={flood ? undefined : () => {}}
    />
  );
}

const list = pane ? (
  <div data-pane style={{ height: pane, overflow: "auto" }}>
    <List />
  </div>
) : (
  <List />
);
createRoot(document.getElementById("root")!).render(query.has("de") ? <LanguageProvider wording={GERMAN_WORDING}>{list}</LanguageProvider> : list);
