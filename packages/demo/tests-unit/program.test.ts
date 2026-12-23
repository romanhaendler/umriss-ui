/* A file is parsed once however many programs read it - and again as soon as it says something else. */

import { expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProgram } from "../src/tooling/program";

it("hands a later program the same parsed file, and a changed one anew", () => {
  const dir = mkdtempSync(join(tmpdir(), "program-"));
  const file = join(dir, "a.ts");
  const read = () => createProgram([file], { noLib: true }).getSourceFile(file)!;
  writeFileSync(file, "export const a = 1;\n");
  const first = read();
  expect(read()).toBe(first);
  writeFileSync(file, "export const a = 2;\n");
  expect(read().text).toBe("export const a = 2;\n");
  rmSync(dir, { recursive: true });
});
