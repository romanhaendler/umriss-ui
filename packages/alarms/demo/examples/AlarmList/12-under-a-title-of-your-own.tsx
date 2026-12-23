import { Card, CardBody, CardHeader } from "@umriss-ui/core";
import { AlarmList, alarmModel } from "../../../src";
import type { Alarm, AlarmType } from "../../../src";

export const title = "Put the list under a title of your own";

export const lead = "A card or a dashboard widget that already says “Alarms” takes `hideHeading`; the grid keeps its name for a screen reader.";

const NOW = new Date(2026, 2, 17, 10, 30).getTime();

const TYPES: AlarmType[] = [{ id: "queue", label: "Queue · depth above limit", priority: "high" }];
const ALERTS: readonly Alarm[] = [{ id: "q-1", type: "queue", lifecycle: "active-unacknowledged", raised: NOW - 4 * 60_000 }];

const view = alarmModel({ alarms: ALERTS, types: TYPES, asOf: NOW });

export default function UnderATitleOfYourOwn() {
  return (
    <Card>
      <CardHeader title="Alarms" />
      <CardBody>
        <AlarmList view={view} hideHeading />
      </CardBody>
    </Card>
  );
}
