/* The fixture of features-display-text.spec.ts: the text components in places the demo does not put
   them - a full row, a narrow box, a stretched card, a picture beside initials. */

import "../../src/styles/tokens.css";
import { createRoot } from "react-dom/client";
import {
  Alert, Avatar, Badge, Button, Card, CardBody, CardHeader, Divider, EmptyState, Grid, Heading, Link, Text, VisuallyHidden, ProgressBar, Skeleton,
  Spinner, Stack, Tag, TagGroup,
} from "../../src";

const WORD = "Instandhaltungskoordinationsbeauftragtenverzeichnis";
const PICTURE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='white'/%3E%3C/svg%3E";

createRoot(document.getElementById("root")!).render(
  <div style={{ width: 420 }}>
    <VisuallyHidden as="a" href="#marks" focusable id="skip">
      Skip to the list of every shipment that is still open and has not been promised for this week or the next
    </VisuallyHidden>

    <div id="links">
      <Text>Read the <Link href="#a">delivery terms</Link> before you order.</Text>
      <Alert>See <Link href="#a">the report</Link>.</Alert>
      <Link href="#a">Alone</Link>
      <Stack>
        <Heading>Order</Heading>
        <Badge tone="success">Done</Badge>
        <Tag>Berlin</Tag>
        <Link href="#a">Open</Link>
      </Stack>
    </div>

    <div id="nowrap" style={{ width: 200, whiteSpace: "nowrap" }}>
      <Alert title="Line three runs below the plan of this week">The last shift lost forty minutes at the oven.</Alert>
      <EmptyState title="No incidents in this shift so far" description="Incidents of this shift appear here." />
      <Card>
        <CardHeader title="Open orders of the week that wait" />
        <CardBody>A sentence that is longer than the card is wide.</CardBody>
      </Card>
    </div>

    <div id="rows">
      <Stack gap={3}>
        <Stack direction="row" align="center"><Text>Upload</Text><ProgressBar value={0.5} /></Stack>
        <Stack direction="row" align="center"><Text>{WORD}</Text></Stack>
        <Grid columns={2}><Text>{WORD}</Text><Text>ok</Text></Grid>
      </Stack>
    </div>

    <Card id="focused">
      <CardHeader title="Wide content" actions={<Button size="sm" id="edit">Edit</Button>} />
      <CardBody>
        <p style={{ margin: 0 }}>First</p>
        <pre style={{ margin: 0 }}>{WORD.repeat(3)}</pre>
      </CardBody>
    </Card>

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
