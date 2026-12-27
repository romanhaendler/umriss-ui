/* The fixture of features-display-text.spec.ts: the text components in places the demo does not put
   them - a full row, a narrow box, a stretched card, a picture beside initials. */

import "../../src/styles/tokens.css";
import { createRoot } from "react-dom/client";
import {
  Alert, Avatar, Badge, Button, Card, CardBody, CardHeader, Divider, EmptyState, Grid, Skeleton,
  Spinner, Stack, Tag, TagGroup,
} from "../../src";

const WORD = "Instandhaltungskoordinationsbeauftragtenverzeichnis";
const PICTURE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='white'/%3E%3C/svg%3E";

createRoot(document.getElementById("root")!).render(
  <div style={{ width: 420 }}>
    <div id="narrow" style={{ width: 160 }}>
      <Tag onRemove={() => {}}>{WORD}</Tag>
      <TagGroup aria-label="long"><Tag>{WORD}</Tag></TagGroup>
      <EmptyState title={WORD} description={WORD} />
      <Divider label={WORD} />
    </div>

    <div id="squeeze" style={{ width: 260 }}>
      <Stack direction="row" align="center"><Skeleton circle width={32} height={32} /><div style={{ flex: "1 0 auto", width: 250 }}>name</div></Stack>
      <Stack direction="row" align="center"><Spinner /><span>Loading the orders of the last twelve months from the archive</span></Stack>
    </div>

    <div id="marks">
      <Alert tone="neutral" title="Titled" onDismiss={() => {}}>Body</Alert>
      <Alert tone="neutral">Untitled body</Alert>
      <Alert tone="neutral" title="Only a title" />
      <Alert tone="neutral" title="Only a title" onDismiss={() => {}} />
      <Tag onRemove={() => {}}>Berlin</Tag>
      <Badge>Plain</Badge> <Badge pill>12</Badge>
      <Spinner />
      <EmptyState title="Empty" icon={<span />} />
    </div>

    <p id="line">
      <Avatar name="Ada Lovelace" size="sm" /> text <Avatar name="Pic" size="sm" src={PICTURE} />
    </p>
    <Avatar name="👩‍🚀 Astro" size="sm" id="wide-initials" />

    <Card id="flush">
      <CardHeader title="Table" divider />
      <CardBody flush>
        <div className="probe">rows</div>
      </CardBody>
    </Card>

    <Card id="folded" collapsible defaultCollapsed>
      <CardHeader title="Folded" divider />
      <CardBody>Body</CardBody>
    </Card>
    <Card id="open" collapsible>
      <CardHeader title="Open" />
      <CardBody>Body</CardBody>
    </Card>

    <Grid columns={2} id="stretched">
      <Card><div style={{ height: 400 }} /></Card>
      <Card><EmptyState title="Nothing" /></Card>
    </Grid>
  </div>,
);
