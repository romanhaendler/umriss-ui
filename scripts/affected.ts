/* Which packages a change affects, and why. `pnpm affected [base]` prints it for
   the working tree against a base commit (default origin/main); the local quick
   check (check.mjs --affected) and the workflow (--github) read the same rule.

   A changed package affects itself and every package whose manifest depends on
   it, directly or not (scope "full"). A demo may also reach another package's
   source by alias; a package reached only so runs what looks at its demo (scope
   "demo"). Whatever the rule does not know affects everything. */
import { execFileSync } from "node:child_process";
import { appendFileSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKAGES } from "./ports.ts";

type Name = (typeof PACKAGES)[number];
export type Affected = { name: Name; scope: "full" | "demo"; reasons: string[]; tests: string[] };
type Options = { root: string; before?: (path: string) => string | undefined };

const SECTIONS = ["dependencies", "devDependencies", "peerDependencies"] as const;
const isPackage = (name: string): name is Name => (PACKAGES as readonly string[]).includes(name);

export function dependenciesOf(pkg: string, root: string): Name[] {
  const manifest = JSON.parse(readFileSync(join(root, `packages/${pkg}/package.json`), "utf8"));
  const names = SECTIONS.flatMap((s) => Object.keys(manifest[s] ?? {}));
  return names.map((n) => n.replace("@umriss-ui/", "")).filter(isPackage);
}

export function aliasesOf(pkg: string, root: string): Name[] {
  const config = readFileSync(join(root, `packages/${pkg}/vite.demo.config.ts`), "utf8");
  const reached = [...config.matchAll(/new URL\("\.\.\/([a-z]+)\//g)].map((m) => m[1] as string);
  return [...new Set(reached.filter(isPackage))];
}

/* What a release raises in a manifest: the version and the ranges between the packages. */
const unreleased = (text: string) => {
  const manifest = JSON.parse(text);
  delete manifest.version;
  for (const section of SECTIONS) {
    for (const name of Object.keys(manifest[section] ?? {})) {
      if (name.startsWith("@umriss-ui/")) manifest[section][name] = String(manifest[section][name]).replace(/\d+\.\d+\.\d+.*/, "");
    }
  }
  return JSON.stringify(manifest);
};

const isDocument = (path: string) => /^(docs|\.scratch)\/|^[^/]+\.md$|^LICENSE$|^packages\/[a-z]+\/(docs\/|[^/]+\.md$|LICENSE$)/.test(path) && !path.startsWith("packages/demo/");

export function affected(paths: string[], { root, before }: Options): { packages: Affected[]; code: boolean; build: boolean } {
  const reasons = new Map<Name, string[]>();
  const full = (name: Name, why: string) => reasons.set(name, [...(reasons.get(name) ?? []), why]);
  let build = false;
  for (const path of paths) {
    const [, pkg, rest] = /^packages\/([a-z]+)\/(.+)$/.exec(path) ?? [];
    if (rest === "CHANGELOG.md" && pkg && isPackage(pkg)) {
      build = true; // check:dist reads it
      continue;
    }
    if (isDocument(path)) continue;
    build = true;
    if (pkg && isPackage(pkg)) {
      if (rest === "package.json") {
        const old = before?.(path);
        if (old !== undefined && unreleased(old) === unreleased(readFileSync(join(root, path), "utf8"))) continue;
      }
      if (!reasons.get(pkg)?.some((r) => r.startsWith("changed"))) full(pkg, `changed: ${path}`);
    } else {
      for (const name of PACKAGES) if (!reasons.has(name)) full(name, `everything: ${path}`);
    }
  }

  /* Dependents, until nothing new comes in. */
  for (let grew = true; grew; ) {
    grew = false;
    for (const name of PACKAGES) {
      const via = !reasons.has(name) && dependenciesOf(name, root).find((d) => reasons.has(d));
      if (via) {
        full(name, `depends on ${via}`);
        grew = true;
      }
    }
  }

  const packages = PACKAGES.flatMap((name): Affected[] => {
    const why = reasons.get(name);
    if (why) return [{ name, scope: "full", reasons: why, tests: [] }];
    const reached = aliasesOf(name, root).filter((a) => reasons.has(a));
    if (reached.length === 0) return [];
    const dir = `packages/${name}/tests-unit`;
    /* The smoke test, and whatever reads a reached package's files directly. */
    const tests = readdirSync(join(root, dir))
      .filter((f) => /\.test\.tsx?$/.test(f))
      .filter((f) => f.startsWith("demo-smoke") || reached.some((r) => readFileSync(join(root, dir, f), "utf8").includes(`../../${r}/`)))
      .map((f) => `tests-unit/${f}`);
    return [{ name, scope: "demo", reasons: [`its demo reaches ${reached.join(", ")}`], tests }];
  });
  return { packages, code: reasons.size > 0, build };
}

/* The working tree against the merge base of `base` and HEAD, uncommitted and
   untracked files included. Without a base that git knows: everything. */
export function affectedSince(base: string | undefined, root: string) {
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  let from: string;
  try {
    from = git("merge-base", base || "no-base", "HEAD").trim();
  } catch {
    return affected([`no base commit (${base || "none given"})`], { root });
  }
  const list = (...args: string[]) => git(...args).split("\0").filter(Boolean);
  const paths = [...list("diff", "--name-only", "--no-renames", "-z", from), ...list("ls-files", "--others", "--exclude-standard", "-z")];
  const before = (path: string) => {
    try {
      return git("show", `${from}:${path}`);
    } catch {
      return undefined;
    }
  };
  return affected(paths, { root, before });
}

export function describe({ packages, code, build }: ReturnType<typeof affected>): string {
  if (!code) return build ? "affected: no package; the site's gates and the built packages" : "affected: no package; the site's gates";
  return ["affected:", ...packages.map((p) => `  ${p.name}${p.scope === "demo" ? " (demo only)" : ""} - ${p.reasons.join("; ")}`)].join("\n");
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const base = args.find((a) => !a.startsWith("--"));
  const found = affectedSince(args.includes("--github") ? base : (base ?? "origin/main"), join(fileURLToPath(import.meta.url), "../.."));
  console.log(describe(found));
  if (args.includes("--github")) {
    const { packages, code, build } = found;
    const unit = packages.map((p) => ({ package: p.name as string, tests: p.tests.join(" ") }));
    /* The shell's tests read every package's files, so any code change runs them. */
    if (code) unit.push({ package: "demo", tests: "" });
    const outputs = {
      full: packages.filter((p) => p.scope === "full").map((p) => p.name).join(" "),
      demo: packages.filter((p) => p.scope === "demo").map((p) => p.name).join(" "),
      unit: JSON.stringify(unit),
      layout: JSON.stringify(packages.map((p) => p.name)),
      code: String(code),
      build: String(build),
    };
    appendFileSync(process.env.GITHUB_OUTPUT as string, Object.entries(outputs).map(([k, v]) => `${k}=${v}\n`).join(""));
  }
}
