/* The fixture of features-surfaces.spec.ts: a context menu opened again and in a shadow root, a
   tooltip and a modal where an application transforms the dialog, a spinner with its own edge.

   `?case=menu|shadow|scaled|spinner` */

import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import css from "../../src/styles/tokens.css?inline";
import "../../src/styles/tokens.css";
import { Button, ContextMenu, MenuItem, Modal, ModalBody, ModalHeader, Spinner, Tooltip, useContextMenuTrigger } from "../../src";

function AreaMenu() {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const trigger = useContextMenuTrigger(setAt);
  return (
    <>
      <button type="button" {...trigger} style={{ ...trigger.style, margin: 100, width: 600, height: 300 }}>Area</button>
      <ContextMenu open={!!at} onOpenChange={(open) => !open && setAt(null)} position={at ?? { x: 0, y: 0 }} aria-label="Area">
        <MenuItem>Cut</MenuItem>
      </ContextMenu>
    </>
  );
}

function Scaled() {
  const own = useRef<HTMLDialogElement>(null);
  const [modal, setModal] = useState(false);
  useEffect(() => own.current!.showModal(), []);
  return (
    <>
      <style>{"@keyframes pop { from { transform: scale(0.9) } } .pop { animation: pop 0.2s }"}</style>
      <dialog ref={own} style={{ transform: "scale(0.8)", width: 600, height: 400 }}>
        <div style={{ padding: "150px 0 0 300px", display: "flex", gap: 8 }}>
          <Tooltip content="A tip" delay={0}><Button>Tipped</Button></Tooltip>
          <Button onClick={() => { own.current!.close(); setModal(true); }}>Open modal</Button>
        </div>
      </dialog>
      <Modal className="pop" open={modal} onClose={() => setModal(false)}>
        <ModalHeader title="Own" />
        <ModalBody>Text</ModalBody>
      </Modal>
    </>
  );
}

const cases = {
  menu: <AreaMenu />,
  shadow: <AreaMenu />,
  scaled: <Scaled />,
  spinner: (
    <div style={{ padding: 20 }}>
      <Spinner data-testid="attributes" width={32} height={32} />
      <Spinner data-testid="string" width="32" height="32" />
      <Spinner data-testid="size" size={32} />
      <Spinner data-testid="plain" />
    </div>
  ),
};

const name = new URLSearchParams(location.search).get("case") as keyof typeof cases;
const root = document.getElementById("root")!;
let host: Element | ShadowRoot = root;
if (name === "shadow") {
  host = root.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync([...document.styleSheets].flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join("\n") + css);
  host.adoptedStyleSheets = [sheet];
}
createRoot(host).render(cases[name]);
