/* The ten test files that took longest, from vitest's JSON reports. A file's
   time runs from its first test to the end of its last: without the
   environment and the imports. */
import { relative } from "node:path";

type Report = { testResults: { name: string; startTime: number; endTime: number }[] };

export const slowest = (reports: Report[], root: string): string[] =>
  reports
    .flatMap((report) => report.testResults)
    .map(({ name, startTime, endTime }) => ({ name, seconds: (endTime - startTime) / 1000 }))
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, 10)
    .map(({ name, seconds }) => `${seconds.toFixed(1).padStart(5)} s  ${relative(root, name).replaceAll("\\", "/")}`);
