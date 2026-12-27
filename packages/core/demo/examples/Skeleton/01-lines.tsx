import { Skeleton } from "../../../src";

export const title = "Lines of text to come";
export const lead = "A line per line of text, the last one shorter, so the placeholder has the height the text will have.";

export default function Lines() {
  return (
    /* 0.75em and 0.375em above and below: a line of body text each. */
    <div style={{ display: "grid", maxWidth: 420, fontSize: "var(--u-text-md)" }}>
      {["100%", "100%", "60%"].map((width, line) => (
        <Skeleton key={line} width={width} height="0.75em" style={{ marginBlock: "0.375em" }} />
      ))}
    </div>
  );
}
