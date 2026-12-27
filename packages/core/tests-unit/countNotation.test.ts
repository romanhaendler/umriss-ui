/* A count in a sentence carries the group separator of the language in use:
   the component hands the written number to the wording. */

import { describe, expect, it } from "vitest";
import { DEFAULT_FORMATS, DEFAULT_WORDING } from "../src";
import type { Formats, Wording } from "../src";
import { formatDuration } from "../src/lib/duration";
import { GERMAN_FORMATS, GERMAN_WORDING } from "../src/lib/language/de";

const N = 3332;
type Entry = (...args: unknown[]) => string;

const sentences = (w: Wording, write: Formats["count"]): Record<string, string> => {
  const call = (name: keyof Wording, ...args: unknown[]) => [name, (w[name] as unknown as Entry)(...args)] as const;
  const one = (name: keyof Wording, ...args: unknown[]) => call(name, ...args, write(N));
  const two = (name: keyof Wording, keys: string[], ...args: unknown[]) => call(name, ...args, Object.fromEntries(keys.map((key) => [key, write(N)])));
  const summary = { lanes: N, subtasks: N, from: "a", to: "b", overlaps: N, violated: N, blocked: N, milestones: N, blockedTimes: N };
  return Object.fromEntries([
    ...(["optionScopeSelected", "manageMoreSelected", "optionCount", "selectionCount", "paletteFindCount", "paletteMoreFinds", "days", "daysSelected", "daysAllDay", "hoursShort", "minutesShort", "tableSelectedCount", "toastDeckCount", "scheduleLaneCount", "calculationOperandCount", "alarmActiveBehindFilter", "alarmNoneInViewHint", "alarmAcknowledgeMany", "alarmAcknowledgeInView", "alarmAcknowledgeSelected", "alarmSnoozeMany", "alarmUnsnoozeMany", "alarmChatterHint", "alarmActiveUnacknowledged", "alarmBannerMore", "alarmHidden"] as const).map((name) => one(name, N)),
    two("multiSelectSummary", ["selected", "total"], N, N),
    one("rangePreview", "a", "b", N),
    two("alarmFloodHint", ["count", "minutes"], N, 10),
    two("dashboardPlace", ["place", "of"], N, N),
    two("dashboardHead", ["place", "of"], "T", N, N),
    two("dashboardHeadLocked", ["place", "of"], "T", N, N),
    two("dashboardMoved", ["from", "to", "of"], "T", N, N, N),
    two("dashboardAdded", ["place", "of"], "T", N, N),
    two("scheduleSummary", Object.keys(summary), summary),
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
