import { Card, CardBody, CardHeader, Text } from "@umriss-ui/core";
import { useTable } from "../../../src";

export const title = "With a note beneath, in a stretched Card";

export const lead = "A table fills a parent of definite height whole, and a Card that a grid row stretches gives its body one. What shares the body with the table then needs a body that divides its height: as a flex column it keeps the note's height for the note, and the table fills the rest. In a plain `<div>` around both, the table is as tall as its rows and the note follows it.";

interface Depot {
  id: string;
  name: string;
  docks: number;
}

const DEPOTS: Depot[] = [
  { id: "north", name: "North depot", docks: 12 },
  { id: "south", name: "South depot", docks: 8 },
  { id: "harbour", name: "Harbour depot", docks: 21 },
];

const NOTE = "Docks in service today.";

export default function NoteBeneathInAStretchedCard() {
  const fills = useTable(DEPOTS, { rowKey: (d) => d.id });
  const flows = useTable(DEPOTS, { rowKey: (d) => d.id });

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "var(--u-space-4)" }}>
      <Card data-way="fills">
        <CardHeader title="The table fills" />
        <CardBody style={{ display: "flex", flexDirection: "column", gap: "var(--u-space-3)" }}>
          <fills.Table aria-label="Depots, filling the Card">
            <fills.Column value="name" label="Depot" rowHeader />
            <fills.Column value="docks" label="Docks" />
          </fills.Table>
          <Text size="xs" tone="muted">{NOTE}</Text>
        </CardBody>
      </Card>
      <Card data-way="flows">
        <CardHeader title="The table flows" />
        <CardBody>
          <div style={{ display: "grid", gap: "var(--u-space-3)" }}>
            <flows.Table aria-label="Depots, as tall as their rows">
              <flows.Column value="name" label="Depot" rowHeader />
              <flows.Column value="docks" label="Docks" />
            </flows.Table>
            <Text size="xs" tone="muted">{NOTE}</Text>
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="A taller neighbour" />
        <CardBody>
          <div style={{ height: 320 }} />
        </CardBody>
      </Card>
    </div>
  );
}
