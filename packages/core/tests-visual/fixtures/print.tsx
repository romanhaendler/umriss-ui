/* The fixture of features-print.spec.ts: what paper gets of each component. `?case=card` and `?case=breaks`
   are the long pages whose breaks are looked at; without a query the page holds one of each mark and field.
   `?dark` is a dark application. */

import "../../src/styles/tokens.css";
import { createRoot } from "react-dom/client";
import { useTable } from "@umriss-ui/table";
import {
  Accordion, AccordionItem, Alert, Badge, Breadcrumb, Button, Card, CardBody, CardHeader, Checkbox, ColorPicker,
  Divider, FileInput, FormField, Input, Meter, MultiSelect, NumberInput, ProgressBar, RadioGroup, RangeSlider,
  SegmentedControl, Skeleton, Slider, Splitter, Stat, Stepper, Switch, Tab, TabList, TabPanel, Tabs, Tag, Textarea,
  TimeInput,
} from "../../src";

const query = new URLSearchParams(location.search);
if (query.has("dark")) document.documentElement.style.cssText = "color-scheme: dark; background: var(--u-color-bg)";

const numbers = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const people = ["Marta Lindqvist", "Arjun Rao", "Chloe Ferreira", "Noor Haddad", "Ines Kowalski", "Tom Brandt"];
const lines = (count: number) => numbers(count).map((n) => <div key={n}>Line {n} of the pane</div>);
const spacer = <div style={{ height: 700 }}>Before</div>;

const rows = numbers(70).map((n) => ({ n, name: `Row number ${n} end` }));

function LongTable() {
  const { Table, Column } = useTable(rows, { rowKey: (row) => row.n });
  return (
    <Table>
      <Column value="name" label="Position" rowHeader />
      <Column value="n" label="Figure" numeric aggregate="sum" />
    </Table>
  );
}

const cards = (
  <>
    {spacer}
    <Card id="long"><CardHeader title="Plain" /><CardBody><LongTable /></CardBody></Card>
    <Card id="flush"><CardHeader title="Flush" /><CardBody flush><LongTable /></CardBody></Card>
    <Card id="folding" collapsible><CardHeader title="Folding" /><CardBody><LongTable /></CardBody></Card>
  </>
);

const breaks = (
  <div style={{ display: "grid", gap: 12 }}>
    <div style={{ height: 960 }}>Before</div>
    <Stat id="stat" label="p95 latency" value={262} unit="ms" history={[1, 4, 2, 6, 5]} />
    <div style={{ height: 900 }}>Between</div>
    <Alert id="alert" title="Alarm limit breached">Two of the three samples are past the limit of the line.</Alert>
    <div style={{ height: 940 }}>Between</div>
    <FormField label="Reviewer" hint="Who signs the report."><Input defaultValue="On-call lead" /></FormField>
    <SegmentedControl aria-label="Shift" defaultValue="a" options={[{ value: "a", label: "Early" }, { value: "b", label: "Late" }]} />
    <Card id="plain-card"><CardHeader title="A card without a table" /><CardBody>{lines(8)}</CardBody></Card>
  </div>
);

const marks = (
  <div style={{ display: "grid", gap: 16, maxWidth: 640 }}>
    <div id="checks" style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
      <Checkbox label="Checked" defaultChecked />
      <Checkbox label="Mixed" indeterminate />
      <Checkbox label="Empty" />
      <Switch label="On" defaultChecked />
      <Switch label="Off" />
    </div>
    <RadioGroup aria-label="Level" defaultValue="b" options={[{ value: "a", label: "Low" }, { value: "b", label: "High" }]} />
    <div id="buttons" style={{ display: "flex", gap: 8 }}>
      <Button>Primary</Button>
      <Button variant="danger">Danger</Button>
      <Button disabled>Disabled</Button>
      <Button loading>Loading</Button>
      <Button variant="secondary">Secondary</Button>
    </div>
    <div id="badges" style={{ display: "flex", gap: 8 }}>
      <Badge tone="success">Done</Badge>
      <Badge tone="danger">Late</Badge>
      <Tag onRemove={() => {}}>Berlin</Tag>
    </div>
    <Stepper current={2} steps={[{ label: "Detect" }, { label: "Ack" }, { label: "Fix" }, { label: "Review" }]} />
    <Meter value={0.9} tone="danger" label="Budget" showValue />
    <ProgressBar value={0.4} label="Upload" showValue />
    <ProgressBar label="Working" />
    <Slider aria-label="One" defaultValue={40} />
    <RangeSlider aria-label="Two" defaultValue={[20, 70]} />
    <Skeleton />
    <ColorPicker aria-label="Colour" defaultValue="#2563eb" />
    <Divider label="Buttons" />
    <Divider />
    <Stat id="stat" label="p95" value={262} unit="ms" history={[1, 4, 2, 6, 5]} />
    <Tabs defaultValue="line-12">
      <TabList aria-label="Lines">
        {numbers(20).map((n) => <Tab key={n} value={`line-${n}`}>Line {n} of tabs</Tab>)}
      </TabList>
      <TabPanel value="line-12">The twelfth panel</TabPanel>
    </Tabs>
    <Breadcrumb items={numbers(9).map((n) => ({ label: `A level of the plant, no. ${n}`, href: n < 9 ? "#" : undefined }))} />
    <div style={{ width: 320 }}>
      <MultiSelect aria-label="People" defaultValue={people} options={people.map((p) => ({ value: p, label: p }))} />
    </div>
    <SegmentedControl aria-label="Options" defaultValue="o9" options={numbers(14).map((n) => ({ value: `o${n}`, label: `Option ${n}` }))} />
    <Textarea aria-label="Note" rows={3} defaultValue={numbers(9).map((n) => `note line ${n}`).join("\n")} />
    <NumberInput aria-label="Count" defaultValue={4} />
    <TimeInput aria-label="Start" defaultValue="14:30" />
    <Input aria-label="Search" clearable defaultValue="pump" />
    <FileInput aria-label="Report" defaultValue={[new File(["x"], "report.pdf")]} />
    <Card collapsible defaultCollapsed><CardHeader title="Folded card" /><CardBody>hidden words of the card</CardBody></Card>
    <Accordion defaultValue={["b"]}>
      <AccordionItem value="a" title="Closed section">hidden words of the section</AccordionItem>
      <AccordionItem value="b" title="Open section">shown words of the section</AccordionItem>
    </Accordion>
    <Splitter id="split" aria-label="Across" style={{ height: 120 }}><div>{lines(30)}</div><div>{lines(10)}</div></Splitter>
    <Splitter id="stacked" aria-label="Down" orientation="vertical" style={{ height: 200 }}><div>{lines(30)}</div><div>{lines(10)}</div></Splitter>
  </div>
);

createRoot(document.getElementById("root")!).render(
  query.get("case") === "card" ? cards : query.get("case") === "breaks" ? breaks : marks,
);
