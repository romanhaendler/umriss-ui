/* Which packages a change affects (scripts/affected.ts), with the workspace's
   real manifests and demo configurations, and the demos' imports held against
   what the script reads from those. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { affected, aliasesOf, dependenciesOf } from "../../../scripts/affected.ts";
import { PACKAGES } from "../../../scripts/ports.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (path: string) => readFileSync(join(root, path), "utf8");
const of = (paths: string[], before: (path: string) => string | undefined = () => undefined) => {
  const { packages, code, build } = affected(paths, { root, before });
  const named = (scope: string) => packages.filter((p) => p.scope === scope).map((p) => p.name);
  return { full: named("full"), demo: named("demo"), code, build };
};
const ALL = { full: [...PACKAGES], demo: [], code: true, build: true };

describe("affected", () => {
  it("schedule alone: schedule, and core's demo", () => {
    expect(of(["packages/schedule/src/index.ts"])).toEqual({ full: ["schedule"], demo: ["core"], code: true, build: true });
  });

  it("charts: charts, schedule, and the demos of core and the dashboard", () => {
    expect(of(["packages/charts/src/limit.ts"])).toEqual({ full: ["charts", "schedule"], demo: ["core", "dashboard"], code: true, build: true });
  });

  it("table: table, alarms, and core's demo", () => {
    expect(of(["packages/table/src/index.ts"])).toEqual({ full: ["table", "alarms"], demo: ["core"], code: true, build: true });
  });

  it.each(["packages/core/src/index.ts", "packages/demo/src/index.ts", "pnpm-lock.yaml", "scripts/check.mjs", ".github/workflows/ci.yml", "something/new.txt"])(
    "%s: everything",
    (path) => {
      expect(of([path])).toEqual(ALL);
    },
  );

  it("documents only: no package, no lint, types or build", () => {
    const paths = ["README.md", "docs/adr/0001-x.md", ".scratch/a/spec.md", "packages/table/README.md", "packages/table/API.md", "packages/core/docs/glyphs.md"];
    expect(of(paths)).toEqual({ full: [], demo: [], code: false, build: false });
  });

  const unitOf = (paths: string[]) => affected(paths, { root }).unit.map((u) => [u.package, ...u.tests].join(" "));

  it("runs the shell's unit tests on every change, documents and releases included", () => {
    expect(unitOf(["docs/adr/0001-x.md"])).toEqual(["demo"]);
    expect(unitOf(["packages/table/CHANGELOG.md"])).toEqual(["demo"]);
    expect(unitOf(["packages/schedule/src/index.ts"]).at(-1)).toBe("demo");
  });

  it("runs a package's tests that read documents for a changed document of it", () => {
    expect(unitOf(["packages/core/README.md"])).toEqual(["core tests-unit/contrast.test.ts", "demo"]);
    /* Beside another package's change, as a package reached by core's demo alone. */
    const core = unitOf(["packages/core/README.md", "packages/table/src/index.ts"]).find((u) => u.startsWith("core"))!;
    expect(core).toContain("tests-unit/contrast.test.ts");
    expect(core).toContain("tests-unit/demo-smoke");
  });

  it("a release commit with a fix in one package: that package's set", () => {
    const manifests = PACKAGES.map((p) => `packages/${p}/package.json`);
    const logs = PACKAGES.map((p) => `packages/${p}/CHANGELOG.md`);
    const before = (path: string) => read(path).replace(/("version": "|workspace:\^)\d+\.\d+\.\d+/g, "$10.0.1");
    expect(of([...manifests, ...logs, "packages/schedule/src/index.ts"], before)).toEqual({ full: ["schedule"], demo: ["core"], code: true, build: true });
    /* The release alone still builds: the built packages are checked. */
    expect(of([...manifests, ...logs], before)).toEqual({ full: [], demo: [], code: false, build: true });
  });

  it("a manifest that changes more than its version counts", () => {
    const before = (path: string) => read(path).replace('"sideEffects"', '"sideEffect"');
    expect(of(["packages/schedule/package.json"], before).full).toEqual(["schedule"]);
    /* A new or deleted manifest has no earlier state to compare. */
    expect(of(["packages/schedule/package.json"]).full).toEqual(["schedule"]);
  });

  it("runs a demo-only package's smoke test and the tests that read the changed sources", () => {
    const found = affected(["packages/charts/src/limit.ts"], { root });
    const core = found.unit.find((u) => u.package === "core")!;
    expect(core.tests).toContain("tests-unit/demo-smoke.test.tsx");
    expect(core.tests).toContain("tests-unit/limitConformance.test.ts");
    expect(core.tests).not.toContain("tests-unit/dates.test.ts");
    expect(found.packages.find((p) => p.name === "core")!.reasons.join()).toMatch(/demo.*charts/);
  });
});

describe("the demos' aliases", () => {
  const sources = (dir: string): string[] =>
    readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
      const path = `${dir}/${e.name}`;
      if (e.name.startsWith(".") || e.name === "node_modules") return [];
      return e.isDirectory() ? sources(path) : /\.tsx?$/.test(e.name) ? [path] : [];
    });

  it.each([...PACKAGES])("%s: the script knows every package its demo imports, and no other alias", (pkg) => {
    const imports = new Set<string>();
    for (const file of sources(`packages/${pkg}/demo`)) {
      for (const [, name, relative] of read(file).matchAll(/^(?:import|export)\b[^;]*?["'](?:@umriss-ui\/([a-z]+)|(?:\.\.\/)+([a-z]+)\/src\/)/gm)) {
        const other = (name ?? relative) as string;
        if (other !== pkg && (PACKAGES as readonly string[]).includes(other)) imports.add(other);
      }
    }
    const aliases: string[] = aliasesOf(pkg, root);
    const dependencies: string[] = dependenciesOf(pkg, root);
    expect([...imports].filter((i) => !aliases.includes(i) && !dependencies.includes(i))).toEqual([]);
    expect(aliases.filter((a) => !imports.has(a) && !dependencies.includes(a))).toEqual([]);
  });
});
