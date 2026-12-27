/* The fixture of features-print.spec.ts: an alarm list longer than a sheet, with text after it.
   `?gap=` pushes it down the first sheet. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { AlarmList, alarmModel } from "../../src";
import type { Alarm, AlarmType } from "../../src";

const long = new URLSearchParams(location.search).has("long");
const at = (hours: number, minutes = 0) => new Date(2026, 2, 17, hours, minutes).getTime();
const TYPES: AlarmType[] = Array.from({ length: 30 }, (_, i) => ({
  id: `t${i + 1}`,
  label: long ? `Coolant level low on the main spindle of machining centre ${i + 1}, hall two, line four` : `Checkout · alarm number ${i + 1} of thirty, latency above 300 ms`,
  priority: "medium",
}));
const ALARMS: Alarm[] = TYPES.map((type, i) => ({ id: `a${i + 1}`, type: type.id, lifecycle: "active-unacknowledged", raised: at(9, i) }));
const view = alarmModel({ alarms: ALARMS, types: TYPES, asOf: at(10, 30) });
const gap = Number(new URLSearchParams(location.search).get("gap") ?? 0);

createRoot(document.getElementById("root")!).render(
  <>
    <div style={{ minHeight: gap, paddingBottom: 12 }}>Before the list.</div>
    <AlarmList view={view} />
    <p>After the list.</p>
  </>,
);
