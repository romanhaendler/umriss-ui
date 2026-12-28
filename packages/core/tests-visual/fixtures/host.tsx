/* The fixture of features-host-page.spec.ts: the library in a page that is not its own - zoomed or
   transformed, in a shadow root or an iframe, with a framework's CSS, dark in part.

   `?zoom=1.25&on=html|body|wrap|portal`, `?transform` (with `on=portal`), `?host=shadow|frame`,
   `?css=label`. */

import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import css from "../../src/styles/tokens.css?inline";
import "../../src/styles/tokens.css";
import {
  Button, Checkbox, Combobox, CommandPalette, ContextMenu, Drawer, type DrawerProps, FormField, Input, Menu, MenuItem, Modal, ModalBody,
  ModalFooter, ModalHeader, RadioGroup, RangeSlider, SegmentedControl, Slider, Switch, ToastProvider, Tooltip, UmrissProvider, useToast,
} from "../../src";

const query = new URLSearchParams(location.search);
const zoom = query.get("zoom") ?? "";
const on = query.get("on") ?? "body";
const style: Record<string, string> = {
  ...(zoom && { zoom }),
  ...(query.has("transform") && { transform: "scale(0.8)", transformOrigin: "top left" }),
};
const FRUIT = [{ value: "a", label: "Apple" }, { value: "b", label: "Banana" }];

function Controls({ tall }: { tall?: boolean }) {
  const { toast } = useToast();
  const [drawer, setDrawer] = useState(false);
  const [modal, setModal] = useState(false);
  const [palette, setPalette] = useState(false);
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  return (
    <div style={{ padding: "40px 120px", display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
      <div id="combo"><Combobox aria-label="Fruit" options={FRUIT} /></div>
      <Menu trigger={<Button>Actions</Button>}>
        <MenuItem onSelect={() => toast({ title: "Saved", duration: 0 })}>Save</MenuItem>
      </Menu>
      <Tooltip content="A short tip" delay={0}><Button>Tipped</Button></Tooltip>
      <Button onClick={() => setDrawer(true)}>Open drawer</Button>
      <Button onClick={() => setModal(true)}>Open modal</Button>
      <Button onClick={() => setPalette(true)}>Open palette</Button>
      <div id="area" style={{ width: 300, height: 60 }} onContextMenu={(event) => { event.preventDefault(); setPoint({ x: event.clientX, y: event.clientY }); }}>Right-click here</div>
      <div id="dark" style={{ colorScheme: "dark", display: "flex", gap: 8 }}>
        <Menu trigger={<Button>Dark actions</Button>}><MenuItem>Save</MenuItem></Menu>
        <Tooltip content="Dark tip" delay={0}><Button>Dark tipped</Button></Tooltip>
      </div>
      <ContextMenu open={!!point} onOpenChange={(open) => !open && setPoint(null)} position={point ?? { x: 0, y: 0 }} aria-label="Area">
        <MenuItem>Cut</MenuItem>
      </ContextMenu>
      <CommandPalette open={palette} onClose={() => setPalette(false)} items={[{ id: "a", label: "Apple" }]} />
      <Drawer {...({ open: drawer, onClose: () => setDrawer(false) } satisfies DrawerProps)}>
        <ModalHeader title="Drawer" />
        <ModalBody>
          <Combobox aria-label="Inner fruit" options={FRUIT} />
          <Menu trigger={<Button>More</Button>}>
            <MenuItem onSelect={() => toast({ title: "Saved in the drawer", duration: 0 })}>Save</MenuItem>
          </Menu>
        </ModalBody>
        <ModalFooter><Button>Done</Button></ModalFooter>
      </Drawer>
      <Modal open={modal} onClose={() => setModal(false)}>
        <ModalHeader title="Modal" />
        <ModalBody><Button onClick={() => toast({ title: "From the modal", duration: 0 })}>Notify</Button></ModalBody>
      </Modal>
      <div id="labels" style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start", width: 420 }}>
        <Checkbox label="Checkbox" />
        <Switch label="Switch" />
        <RadioGroup aria-label="Radios" options={[{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }]} />
        <SegmentedControl aria-label="Segments" options={[{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }]} />
      </div>
      <div id="start" style={{ width: 520 }}>
        <FormField label="Input" labelPlacement="start"><Input /></FormField>
        <FormField label="Segmented" labelPlacement="start"><SegmentedControl options={[{ value: "a", label: "Alpha" }]} /></FormField>
        <FormField label="Small segmented" labelPlacement="start"><SegmentedControl size="sm" options={[{ value: "a", label: "Alpha" }]} /></FormField>
        <FormField label="Slider" labelPlacement="start"><Slider /></FormField>
        <FormField label="Range" labelPlacement="start"><RangeSlider /></FormField>
      </div>
      {tall && <div style={{ height: 3000 }} />}
    </div>
  );
}

function App({ container, tall }: { container?: HTMLElement; tall?: boolean }) {
  const [own, setOwn] = useState<HTMLElement | null>(null);
  const wrap = (children: ReactNode) => (on === "wrap" ? <div style={style}>{children}</div> : children);
  return (
    <UmrissProvider portalTarget={() => container ?? own}>
      <ToastProvider>
        {wrap(<Controls tall={tall} />)}
        {/* A portal target of its own inside a zoomed or transformed wrapper. */}
        {on === "portal" && <div style={style}><div ref={setOwn} /></div>}
      </ToastProvider>
    </UmrissProvider>
  );
}

if (on === "html" || on === "body") Object.assign((on === "html" ? document.documentElement : document.body).style, style);
if (query.get("css") === "label") {
  const sheet = document.createElement("style");
  sheet.textContent = `label { display: inline-block; ${query.has("more") ? "margin-bottom: .5rem; font-weight: bold; float: left; width: 100%;" : ""} }`;
  document.head.append(sheet);
}

const root = document.getElementById("root")!;
const host = query.get("host");
if (host) {
  let scope: Document | ShadowRoot;
  if (host === "shadow") scope = root.attachShadow({ mode: "open" });
  else {
    const frame = document.createElement("iframe");
    frame.style.cssText = "width:900px;height:600px;border:0";
    root.append(frame);
    scope = frame.contentDocument!;
  }
  const doc = scope instanceof ShadowRoot ? document : scope;
  const sheet = doc.createElement("style");
  /* The library's rules as built into this page, into the root or the frame. */
  sheet.textContent = [...document.styleSheets].flatMap((each) => [...each.cssRules].map((rule) => rule.cssText)).join("\n") || css;
  const container = doc.createElement("div");
  if (scope instanceof ShadowRoot) scope.append(sheet, container);
  else {
    scope.head.append(sheet);
    scope.body.append(container);
  }
  const mount = doc.createElement("div");
  container.append(mount);
  createRoot(document.createElement("div")).render(createPortal(<App container={container} tall={host === "frame"} />, mount));
} else {
  createRoot(root).render(<App />);
}
