/* What stands on the sheets (Chromium's `page.pdf()`): a break that cuts or
   overprints shows on paper alone, not under print media emulation. The text
   is read with poppler's `pdftotext`; without it the test is skipped. */

import { execFileSync, spawnSync } from "node:child_process";
import { test, type Page } from "@playwright/test";

const readable = spawnSync("pdftotext", ["-v"]).error === undefined;

export interface Sheets {
  /** The text of each sheet, in its layout. */
  text: string[];
  /** The words of each sheet with their boxes, in points. */
  words: { text: string; left: number; top: number; right: number; bottom: number }[][];
}

/** Prints the page (A4, 12 mm margins, no background graphics - the browser's
    default) into the test's output folder and reads the sheets. */
export async function sheets(page: Page, options: Parameters<Page["pdf"]>[0] = {}): Promise<Sheets> {
  test.skip(!readable, "pdftotext is not installed");
  const path = test.info().outputPath(`sheets-${Date.now()}.pdf`);
  const margin = { top: "12mm", bottom: "12mm", left: "12mm", right: "12mm" };
  await page.pdf({ path, format: "A4", margin, ...options });
  const run = (...args: string[]) => execFileSync("pdftotext", [...args, path, "-"], { encoding: "utf8" });
  const text = run("-layout").split("\f").slice(0, -1);
  const words = run("-bbox")
    .split("</page>")
    .slice(0, -1)
    .map((sheet) =>
      [...sheet.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)].map((m) => ({
        text: m[5]!,
        left: Number(m[1]),
        top: Number(m[2]),
        right: Number(m[3]),
        bottom: Number(m[4]),
      })),
    );
  return { text, words };
}

/** Pairs of words printed over each other. A word's box is taller than the line it
    stands on, so two lines of a paragraph overlap by less than half of it. */
export function overprinted({ words }: Sheets): string[] {
  return words.flatMap((sheet, n) =>
    sheet.flatMap((a, i) =>
      sheet
        .slice(i + 1)
        .filter((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > (a.bottom - a.top) / 2)
        .map((b) => `sheet ${n + 1}: "${a.text}" over "${b.text}"`),
    ),
  );
}
