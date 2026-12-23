import { Stack } from "@umriss-ui/core";
import { ColumnMenu, Toolbar, useTable } from "../../../src";

export const title = "Switch grouping off, or fix it";
export const lead = "`groupable={false}` on a column keeps it out of the grouping choice. On the `Table` it takes the choice away: with `defaultGrouping` the grouping is fixed, for a report whose point it is. Leave it out where the user may change or remove the grouping.";

interface Incident {
  id: string;
  service: string;
  severity: string;
  minutes: number;
}

const INCIDENTS: Incident[] = [
  { id: "INC-1048", service: "Checkout", severity: "SEV1", minutes: 48 },
  { id: "INC-1046", service: "Image service", severity: "SEV2", minutes: 155 },
  { id: "INC-1045", service: "Sign-in", severity: "SEV2", minutes: 45 },
  { id: "INC-1042", service: "Notifications", severity: "SEV3", minutes: 255 },
];

export default function SwitchedOff() {
  const list = useTable(INCIDENTS, { rowKey: (i) => i.id });
  const report = useTable(INCIDENTS, { rowKey: (i) => i.id, defaultGrouping: "severity" });
  return (
    <Stack gap={4}>
      <list.Table aria-label="Incidents, groupable but not by id">
        <Toolbar>
          <ColumnMenu />
        </Toolbar>
        <list.Column value="id" label="Incident" rowHeader groupable={false} />
        <list.Column value="service" label="Service" />
        <list.Column value="severity" label="Severity" />
        <list.Column value="minutes" label="Minutes to resolve" groupable={false} aggregate="sum" />
      </list.Table>
      <report.Table aria-label="Incident report, always by severity" groupable={false}>
        <report.Column value="id" label="Incident" rowHeader />
        <report.Column value="service" label="Service" />
        <report.Column value="severity" label="Severity" />
        <report.Column value="minutes" label="Minutes to resolve" aggregate="sum" />
      </report.Table>
    </Stack>
  );
}
