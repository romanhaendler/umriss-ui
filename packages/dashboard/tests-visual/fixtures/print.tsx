/* The fixture of features-print.spec.ts: tiles that hold more than their rows of the grid. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { useDashboard } from "../../src";
import type { DashboardView } from "../../src";

const VIEW: DashboardView = {
  widgets: [
    { id: "t", type: "rows", size: "wide", options: { name: "Order", count: 20 } },
    { id: "l", type: "lines", size: "wide", options: { name: "Line", count: 20 } },
    { id: "long", type: "rows", size: "wide", options: { name: "Shipment", count: 90 } },
    { id: "f", type: "lines", size: "wide", options: { name: "Figure", count: 1 } },
  ],
};

function Board() {
  const { Dashboard, WidgetType } = useDashboard({ defaultView: VIEW });
  const sizes = { wide: { columns: 6, rows: 4 } };
  return (
    <Dashboard aria-label="Dispatch">
      <WidgetType name="rows" label="Rows" sentence="Rows." sizes={sizes} start="wide" defaultOptions={{ name: "", count: 0 }} title={(o) => `${o.name}s`}>
        {({ options }) => (
          <table>
            <thead>
              <tr>
                <th>Name</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: options.count }, (_, i) => (
                <tr key={i}>
                  <td>
                    {options.name} {i + 1} of {options.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </WidgetType>
      <WidgetType name="lines" label="Lines" sentence="Lines." sizes={sizes} start="wide" defaultOptions={{ name: "", count: 0 }} title={(o) => `${o.name}s`}>
        {({ options }) =>
          Array.from({ length: options.count }, (_, i) => (
            <div key={i}>
              {options.name} {i + 1} of {options.count}
            </div>
          ))
        }
      </WidgetType>
    </Dashboard>
  );
}

createRoot(document.getElementById("root")!).render(<Board />);
