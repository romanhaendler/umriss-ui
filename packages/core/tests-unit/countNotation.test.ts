/* A count in a sentence carries the group separator of the language in use:
   the component hands the formats' writer to the wording. */

import { describe, expect, it } from "vitest";
import { DEFAULT_FORMATS, DEFAULT_WORDING } from "../src";
import type { Formats, Wording } from "../src";
import { formatDuration } from "../src/lib/duration";
import { GERMAN_FORMATS, GERMAN_WORDING } from "../src/lib/language/de";

const N = 3332;
type Entry = (...args: unknown[]) => string;

const sentences = (w: Wording, write: Formats["count"]): Record<string, string> => {
  const call = (name: keyof Wording, ...args: unknown[]) => [name, (w[name] as unknown as Entry)(...args, write)] as const;
  const summary = { lanes: N, subtasks: N, from: "a", to: "b", overlaps: N, violated: N, blocked: N, milestones: N, blockedTimes: N };
  return Object.fromEntries([
    ...(["optionScopeSelected", "manageMoreSelected", "optionCount", "selectionCount", "paletteFindCount", "paletteMoreFinds", "days", "daysSelected", "daysAllDay", "hoursShort", "minutesShort", "tableSelectedCount", "toastDeckCount", "scheduleLaneCount", "calculationOperandCount", "alarmActiveBehindFilter", "alarmNoneInViewHint", "alarmAcknowledgeMany", "alarmAcknowledgeInView", "alarmAcknowledgeSelected", "alarmSnoozeMany", "alarmUnsnoozeMany", "alarmChatterHint", "alarmActiveUnacknowledged", "alarmBannerMore", "alarmHidden"] as const).map((name) => call(name, N)),
    call("multiSelectSummary", N, N),
    call("rangePreview", "a", "b", N),
    call("alarmFloodHint", N, 10),
    call("dashboardPlace", N, N),
    call("dashboardHead", "T", N, N),
    call("dashboardHeadLocked", "T", N, N),
    call("dashboardMoved", "T", N, N, N),
    call("dashboardAdded", "T", N, N),
    call("scheduleSummary", summary),
  ]);
};

describe.each([
  ["English", DEFAULT_WORDING, DEFAULT_FORMATS, "3,332"],
  ["German", GERMAN_WORDING, GERMAN_FORMATS, "3.332"],
])("counts in %s", (_, wording, formats, written) => {
  it("are written with the group separator in every sentence", () => {
    for (const [name, text] of Object.entries(sentences(wording, formats.count))) {
      expect(text, name).toContain(written);
      expect(text, name).not.toContain(String(N));
    }
  });

  it("are written so in a duration", () => {
    expect(formatDuration(N * 3_600_000, wording, { count: formats.count })).toContain(written);
  });
});
