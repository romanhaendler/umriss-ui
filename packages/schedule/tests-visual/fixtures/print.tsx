/* The fixture of features-print.spec.ts: a plan longer than a sheet; with
   `?grid`, inside a grid, as a widget of a board is. */

import "@umriss-ui/core/styles.css";
import { createRoot } from "react-dom/client";
import { useSchedule } from "../../src";
import type { Subtask, Task } from "../../src";

const at = (hours: number) => new Date(2026, 2, 17, hours).getTime();
const LANES = Array.from({ length: 30 }, (_, i) => `m${i + 1}`);
const ORDERS: readonly Task[] = [{ id: "o", name: "Order 4711", color: "#2563eb" }];
const STEPS: readonly Subtask[] = LANES.flatMap((lane, i) =>
  [0, 1].map((k) => ({ id: `${lane}-${k}`, task: "o", lane, from: at(7 + 4 * k), to: at(9 + 4 * k), name: `Step ${i * 2 + k + 1} of 60` })),
);

function Plan() {
  const { Schedule, Lane, Subtasks, DataTable } = useSchedule({ initialView: { domain: [at(6), at(17)] } });
  return (
    <Schedule aria-label="Thirty machines" height={340} barLabel={(step) => step.name ?? ""}>
      {LANES.map((id, i) => (
        <Lane key={id} id={id} label={`Machine ${i + 1}`} />
      ))}
      <Subtasks data={STEPS} tasks={ORDERS} />
      <DataTable />
    </Schedule>
  );
}

const plan = location.search.includes("grid") ? (
  <div style={{ display: "grid" }}>
    <div>
      <Plan />
    </div>
  </div>
) : (
  <Plan />
);

createRoot(document.getElementById("root")!).render(
  <>
    <p>Before the plan.</p>
    {plan}
    <p>After the plan.</p>
  </>,
);
