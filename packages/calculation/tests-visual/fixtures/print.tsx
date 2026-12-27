/* The fixture of features-print.spec.ts: a calculation longer than a sheet. `?gap=` pushes it down the first sheet. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { Calculation, Given, Product, Sum } from "../../src";

const gap = Number(new URLSearchParams(location.search).get("gap") ?? 0);

createRoot(document.getElementById("root")!).render(
  <>
    <div style={{ minHeight: gap }}>Before the calculation.</div>
    <Calculation aria-label="An order of 24 positions">
      <Sum label="Order" unit="€" decimals={2}>
        {Array.from({ length: 24 }, (_, i) => (
          <Product key={i} label={`Position ${i + 1}`} unit="€" decimals={2}>
            <Given label={`Pieces of ${i + 1}`} value={1000 + i} unit="pcs" />
            <Given label={`Price of ${i + 1}`} value={7.7} unit="€/pc" decimals={2} />
          </Product>
        ))}
      </Sum>
    </Calculation>
    <p>After the calculation.</p>
  </>,
);
