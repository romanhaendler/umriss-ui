/* The fixture of features-rooms.spec.ts: small cards with long titles, locked and not, in German. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { LanguageProvider } from "@umriss-ui/core";
import { GERMAN_WORDING } from "@umriss-ui/core/wording/de";
import { useDashboard } from "../../src";
import type { DashboardView } from "../../src";

const NAMES = ["Utilisation", "Auslastung", "Late", "Orders waiting for a driver at the northern depot of the second shift"];
const VIEW: DashboardView = {
  widgets: NAMES.flatMap((name, i) => [
    { id: `l${i}`, type: "figure", size: "small", options: { name }, locked: true },
    { id: `f${i}`, type: "figure", size: "small", options: { name } },
  ]),
};

function Board() {
  const { Dashboard, WidgetType } = useDashboard({ defaultView: VIEW });
  return (
    <Dashboard aria-label="Dispatch">
      <WidgetType name="figure" label="Figure" sentence="One number." sizes={{ small: { columns: 3, rows: 2 } }} start="small" defaultOptions={{ name: "" }} title={(o) => o.name}>
        {({ options }) => <span>{options.name}</span>}
      </WidgetType>
    </Dashboard>
  );
}

createRoot(document.getElementById("root")!).render(
  <LanguageProvider wording={GERMAN_WORDING}>
    <Board />
  </LanguageProvider>,
);
