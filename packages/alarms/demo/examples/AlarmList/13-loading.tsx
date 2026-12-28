import { AlarmList, alarmModel } from "../../../src";

export const title = "Show that the alerts are on their way";

export const lead = "Pass `loading` while the first answer is out: placeholder rows stand, and the list claims neither quiet nor a count. Over rows already shown, the rows stay and dim.";

const NONE = alarmModel({ alarms: [], types: [], asOf: Date.now() });

export default function Loading() {
  return <AlarmList view={NONE} loading aria-label="Alerts, loading" />;
}
