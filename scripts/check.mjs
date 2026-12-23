// `pnpm check [package]`: the shrink guard, eslint, the package's typecheck and
// its unit tests, in that order; stops at the first failure and names it.
// Without an argument: every package. `--allow <path>` goes on to the guard.
// `pnpm check:affected [base]`: the quick checks of what differs from base
// (affected.ts; default origin/main) - the site's gates and the shell's unit
// tests, then per affected package the same plus typecheck:demo and the quick
// layout checks in Chromium, and the unit tests a changed document needs.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { affectedSince, describe } from "./affected.ts";
import { pnpm } from "./pnpm.mjs";
import { PACKAGES } from "./ports.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const all = [...PACKAGES, "demo"];
const args = process.argv.slice(2);
const allowed = args.flatMap((value, i) => (args[i - 1] === "--allow" ? ["--allow", value] : []));
const [arg] = args.filter((value, i) => !value.startsWith("--") && args[i - 1] !== "--allow");
const bySince = args.includes("--affected");
if (!bySince && arg && !all.includes(arg)) {
  console.error(`check: unknown package "${arg}" (one of ${all.join(", ")})`);
  process.exit(2);
}

const run = (label, cmd, args, env) => {
  console.log(`\n> ${label}`);
  const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });
  if (r.status !== 0) {
    console.error(`\ncheck: FAILED at ${label}`);
    process.exit(r.status ?? 1);
  }
};
const filter = (name) => ["--filter", `@umriss-ui/${name}`];
const script = (name, task) => run(`${name}: ${task}`, ...pnpm([...filter(name), task]));
const lint = (name) => run(`${name}: eslint`, ...pnpm(["exec", "eslint", "--max-warnings", "0", `packages/${name}`]));
const whole = (name) => {
  lint(name);
  script(name, "typecheck");
  script(name, "test:unit");
};

run("shrink guard", "node", ["scripts/check-shrunk.mjs", ...allowed]);
if (!bySince) {
  for (const name of arg ? [arg] : all) whole(name);
} else {
  const found = affectedSince(arg ?? "origin/main", root);
  console.log(`\n${describe(found)}`);
  run("check:site", ...pnpm(["check:site"]));
  if (found.code) whole("demo");
  else script("demo", "test:unit");
  for (const { name, scope } of found.packages) {
    if (scope === "full") whole(name);
    else script(name, "typecheck");
    script(name, "typecheck:demo");
    run(`${name}: quick layout checks`, "node", ["scripts/visual-quick.mjs", name]);
  }
  /* The unit runs that `whole` did not cover: files of a package by name. */
  for (const { package: name, tests } of found.unit) {
    if (tests.length > 0) run(`${name}: unit tests`, ...pnpm([...filter(name), "exec", "vitest", "run", ...tests]));
  }
}
console.log("\ncheck: all passed");
