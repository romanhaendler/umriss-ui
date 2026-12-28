/* The packed package against ADR-0021, before anything is published. The
   package is packed once; what ships is read from that tarball, so a file that
   packing leaves out or changes fails here, and with PACK_DESTINATION set the
   very tarball that passed is left there for npm.

   - every entry the manifest's `exports` names under `import` begins with
     `"use client";`,
   - the main entry imports its stylesheet as its second statement, right after,
   - except where a package names a client file as a third argument: its main
     entry is then server-safe, so it must not begin with the directive and must
     import the client file, and the client file carries the directive and the
     stylesheet import,
   - the stylesheet begins with the layer order,
   - and holds no rule outside the layers, no selector beyond the library's
     own elements,
   - and a stylesheet with `light-dark()` survives Lightning CSS (the minifier
     of Vite 8 and Next 16, whose default targets lack it): the lowered tokens
     read only the switches `--lightningcss-light` and `--lightningcss-dark`,
     and `:root` in the tokens layer declares them to resolve to light,
   - and the entry holds the development-mode expression while no shipped
     JavaScript file holds `import.meta`,
   - and every `import` entry has an equal `default`, which Jest's CommonJS
     resolver reads,
   - and the packed package, installed into a scratch project, passes its
     consumer test (`tests-consumer/`) in a Vitest project and a Jest project
     that hold only the files the README's Testing section gives,
   - and a strict consumer compiles against the declarations of every entry,
     under `bundler` and `node10` resolution,
   - and where a package names a client file, a Server Component module written
     with the packed package renders through React's Flight server (the client
     file as a client reference), decodes through the Flight client and comes
     out as HTML (`scripts/flight/`); the same tree passed through a client
     component of the caller's fails with the package's own message,
   - and an import of any entry that uses nothing leaves a residue under the
     budget (`residue.ts`),
   - and where a package ships `dist/xlsx.js` (the XLSX writer's entry): it imports nothing, is at most
     4 kB minified and gzipped, and the main entry holds no part of the writer,
   - and the packed `docs/llms-full.md`, read without any site, names none,
   - and the changelog has a heading of the package's version, every "Changed"
     entry under it a `Migration:` item, and from 1.0.0 a "Changed" only under
     a major heading,
   - and no `@deprecated` marker in `src/` is older than the rules of the
     package's version allow (ADR-0066 for 0.x, ADR-0083 from 1.0.0).

   Run from a package directory after the build: `node --experimental-strip-types
   ../../scripts/check-dist.ts <entry.js> <stylesheet.css> [client.js]` - the packages call
   it in `prepublishOnly`. */

import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";
import { changelogProblems, manifestProblems, markerProblem, peerProblems } from "./distRules.ts";
import { basename, dirname, join, resolve } from "node:path";
import { transform } from "lightningcss";
import { HOSTED_HOST, SITE } from "../packages/demo/src/address.ts";
import { RESIDUE_BUDGET_BYTES, residueOf } from "./residue.ts";
import { beginsWithLayerOrder, offendersIn } from "./styles/rules.ts";

const [entry, stylesheet, clientFile] = process.argv.slice(2);
if (!entry || !stylesheet) {
  console.error("usage: check-dist.ts <entry.js> <stylesheet.css> [client.js]");
  process.exit(2);
}

const problems: string[] = [];
const exported = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(exported) : [];
const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const scratch = mkdtempSync(join(tmpdir(), "check-dist-"));
process.on("exit", () => rmSync(scratch, { recursive: true, force: true }));
/* `pnpm pack`, because only pnpm rewrites the `workspace:` ranges. */
const pack = spawnSync("pnpm", ["pack", "--pack-destination", join(scratch, "pack")], { encoding: "utf8" });
if (pack.status !== 0) fail(`pnpm pack failed:\n${pack.stdout}${pack.stderr}`);
const tarball = join(scratch, "pack", readdirSync(join(scratch, "pack"))[0]!);
const unpack = (file: string, target: string) => {
  mkdirSync(target, { recursive: true });
  const untar = spawnSync("tar", ["-xzf", file, "-C", target, "--strip-components=1"], { encoding: "utf8" });
  if (untar.status !== 0) fail(`tar failed for ${file}:\n${untar.stderr}`);
};

/* The package as a caller has it, in the `node_modules` of a scratch project:
   unpacked, with its umriss dependencies packed beside it. A symlink to the
   source folder would hide what packing drops, and Vitest would inline the
   package by itself, so the check would pass without the line the README gives. */
const SCOPE = "@umriss-ui/";
const name = (JSON.parse(readFileSync("package.json", "utf8")) as { name: string }).name;
const dependencyTarballs = new Map<string, string>();
const packDependencies = (directory: string) => {
  const own = JSON.parse(readFileSync(join(directory, "package.json"), "utf8")) as { dependencies?: object; peerDependencies?: object };
  for (const dependency of Object.keys({ ...own.dependencies, ...own.peerDependencies })) {
    if (!dependency.startsWith(SCOPE) || dependencyTarballs.has(dependency)) continue;
    const source = join("..", dependency.slice(SCOPE.length));
    const packed = spawnSync("npm", ["pack", "--ignore-scripts", "--silent", "--pack-destination", scratch], { cwd: source, encoding: "utf8" });
    if (packed.status !== 0) fail(`npm pack failed in ${source}:\n${packed.stderr}`);
    dependencyTarballs.set(dependency, join(scratch, packed.stdout.trim().split("\n").pop()!));
    packDependencies(source);
  }
};
packDependencies(".");
const install = (root: string) => {
  for (const [packageName, file] of [[name, tarball] as const, ...dependencyTarballs]) unpack(file, join(root, "node_modules", packageName));
  return join(root, "node_modules", name);
};
const consumerRoot = join(scratch, "consumer");
/* Every file that ships is read here, not in the source folder. */
const built = install(consumerRoot);
const dist = join(built, "dist");

const manifest = JSON.parse(readFileSync(join(built, "package.json"), "utf8")) as { exports: Record<string, unknown>; scripts?: object };
const entries = new Set(
  Object.values(manifest.exports).flatMap((target) => (target && typeof target === "object" && "import" in target ? exported(target.import) : [])),
);
for (const [key, target] of Object.entries(manifest.exports)) {
  if (target && typeof target === "object" && "import" in target && (!("default" in target) || target.default !== target.import)) {
    problems.push(`exports["${key}"] has no "default" equal to its "import"; Jest does not find the entry`);
  }
}
for (const file of entries) {
  const begins = readFileSync(join(built, file), "utf8").startsWith(`"use client";\n`);
  if (clientFile && join(file) === join("dist", entry)) {
    if (begins) problems.push(`${file} begins with "use client"; its entry must run on a server`);
  } else if (!begins) problems.push(`${file} does not begin with "use client"`);
}

/* The documentation travels inside the package and is read without the site:
   an address of the site in it would lead nowhere. */
const documentation = readFileSync(join(built, "docs", "llms-full.md"), "utf8");
if (documentation.includes(new URL(SITE).host) || documentation.includes(HOSTED_HOST)) problems.push("docs/llms-full.md names a site address");

/* The props reference travels, and no script of the repository does (`scripts/packManifest.mjs`). */
if (!existsSync(join(built, "API.md"))) problems.push("the packed package has no API.md");
if (manifest.scripts !== undefined) problems.push(`the packed package.json carries scripts: ${Object.keys(manifest.scripts).join(", ")}`);

const js = readFileSync(join(dist, entry), "utf8");
if (clientFile) {
  if (!js.includes(`from "./${clientFile}"`)) problems.push(`dist/${entry} does not import ./${clientFile}`);
  if (!readFileSync(join(dist, clientFile), "utf8").startsWith(`"use client";\nimport "./${stylesheet}";`)) {
    problems.push(`dist/${clientFile} does not import ./${stylesheet} right after the directive`);
  }
} else if (!js.startsWith(`"use client";\nimport "./${stylesheet}";`)) problems.push(`dist/${entry} does not import ./${stylesheet} right after the directive`);

/* Development mode is one literal expression every toolchain reads (Vite's dev
   server, Node, Jest): a package whose source asks it must still ask it in the
   build, or its warnings were compiled out. `import.meta` in a shipped file
   stops Jest from loading it at all. The expression may stand in any shipped
   file: a package with a client file builds its view, and so its warnings,
   there. */
const DEV_EXPRESSION = `process.env.NODE_ENV !== "production"`;
const sources = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => [file, readFileSync(join("src", file), "utf8")] as const);
const shipped = readdirSync(dist, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".js"))
  .map((file) => [file, readFileSync(join(dist, file), "utf8")] as const);
/* The library build replaces `import.meta.env.*` and would compile a warning
   out without a trace in the build, so the source must not ask it either. */
for (const [file, text] of sources) if (text.includes("import.meta")) problems.push(`src/${file} reads import.meta; ask ${DEV_EXPRESSION} instead`);
if (sources.some(([, text]) => text.includes(DEV_EXPRESSION)) && !shipped.some(([, text]) => text.includes(DEV_EXPRESSION))) {
  problems.push(`no file in dist/ contains the development-mode expression ${DEV_EXPRESSION}`);
}
for (const [file, text] of shipped) {
  if (text.includes("import.meta")) problems.push(`dist/${file} contains import.meta`);
}

/* A renamed name keeps its old form until the rules of its version end it (`distRules.ts`). */
const version = (JSON.parse(readFileSync("package.json", "utf8")) as { version: string }).version;
for (const file of readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.(tsx?|css)$/.test(f))) {
  readFileSync(join("src", file), "utf8").split("\n").forEach((line, index) => {
    const problem = markerProblem(version, line);
    if (problem) problems.push(`src/${file}:${index + 1}: ${problem}`);
  });
}

/* The XLSX writer is an entry of its own (ADR-0019): no import at run time, small, and absent from the main entry. */
if (existsSync(join(dist, "xlsx.js"))) {
  const writer = readFileSync(join(dist, "xlsx.js"), "utf8");
  if (/^\s*import\b|\bfrom\s*["']|\bimport\s*\(/m.test(writer)) problems.push("dist/xlsx.js imports something; it must import nothing at run time");
  const minified = await (createRequire(createRequire(join(process.cwd(), "package.json")).resolve("vite"))("esbuild") as {
    transform: (code: string, options: object) => Promise<{ code: string }>;
  }).transform(writer, { minify: true, format: "esm" });
  const size = gzipSync(minified.code, { level: 9 }).length;
  console.log(`dist/xlsx.js: ${size} B minified and gzipped (limit 4096 B)`);
  if (size > 4096) problems.push(`dist/xlsx.js is ${size} B minified and gzipped, over 4096 B`);
  if (js.includes("[Content_Types].xml")) problems.push(`dist/${entry} contains the XLSX writer`);
}

const css = readFileSync(join(dist, stylesheet), "utf8");
if (!beginsWithLayerOrder(css)) {
  problems.push(`dist/${stylesheet} does not begin with the layer order`);
}
for (const offender of offendersIn(css)) problems.push(`dist/${stylesheet}: ${offender}`);
/* A page that declares no charset reads the stylesheet in its own encoding (`importOwnCss` escapes). */
if (/[^\x00-\x7f]/.test(css)) problems.push(`dist/${stylesheet} holds a character outside ASCII`);

/* The targets are Vite's default (chrome 107, edge 107, firefox 104, safari 16), as `major << 16`. */
if (css.includes("light-dark(")) {
  const lowered = transform({
    filename: stylesheet,
    code: Buffer.from(css),
    targets: { chrome: 107 << 16, edge: 107 << 16, firefox: 104 << 16, safari: 16 << 16 },
  }).code.toString();
  const names = new Set([...lowered.matchAll(/--lightningcss-([\w-]+)/g)].map((match) => match[1]));
  for (const name of names) if (name !== "light" && name !== "dark") problems.push(`dist/${stylesheet}: lowered, it reads --lightningcss-${name}, which nothing declares`);
  const root = /@layer umriss\.tokens\s*\{\s*:root\s*\{([^}]*)\}/.exec(lowered)?.[1] ?? "";
  if (!/--lightningcss-light:\s*initial\s*;/.test(root) || !/--lightningcss-dark:\s*;/.test(root)) {
    problems.push(`dist/${stylesheet}: lowered for Lightning CSS, :root in @layer umriss.tokens does not declare --lightningcss-light: initial and --lightningcss-dark: (empty)`);
  }
}

/* A strict consumer - the strictest settings a library's callers use, and
   `declaration: true` as a wrapper library has it - imports every entry,
   the stylesheet included, and re-exports what a hook returns. A type the
   declarations leave unexported (TS4058), an optional property that rejects
   `undefined`, or a subpath without a declaration shows here. `node10` finds
   the subpaths only through `typesVersions`, and ignores `exports`. */
const subpaths = Object.keys(manifest.exports).map((key) => name + key.slice(1));
const CONSUMER_HOOKS: Record<string, string[]> = {
  "@umriss-ui/core": ["export const toast = () => e0.useToast();", "export const field = () => e0.useFormField();"],
};
const versionOf = (dir: string) => (JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { version: string }).version;
{
  symlinkSync(resolve("node_modules", "@types"), join(consumerRoot, "node_modules", "@types"));
  symlinkSync(resolve("node_modules", "react"), join(consumerRoot, "node_modules", "react"));
  const code = [
    ...subpaths.map((path, index) => (path.endsWith(".css") ? `import "${path}";` : `import * as e${index} from "${path}";`)),
    ...(CONSUMER_HOOKS[name] ?? []),
    `export const entries = { ${subpaths.flatMap((path, index) => (path.endsWith(".css") ? [] : [`e${index}`])).join(", ")} };`,
  ].join("\n");
  writeFileSync(join(consumerRoot, "consumer.ts"), code);
  /* The floor's compiler (TypeScript 5.4, the root's `typescript-floor`) compiles the same files: a
     declaration that needs a newer one fails there. It lacks `noUncheckedSideEffectImports` (from 5.6)
     and keeps every other option; `skipLibCheck` stays off, or an unknown `NoInfer` would pass. */
  const compilers = [
    ["TypeScript " + versionOf(resolve("node_modules", "typescript")), resolve("node_modules", "typescript", "bin", "tsc"), true],
    ["TypeScript " + versionOf(resolve("../../node_modules", "typescript-floor")), resolve("../../node_modules", "typescript-floor", "bin", "tsc"), false],
  ] as const;
  for (const [compiler, tsc, sideEffectImports] of compilers) for (const [moduleName, resolution] of [["ESNext", "bundler"], ["CommonJS", "node10"]]) {
    writeFileSync(
      join(consumerRoot, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          strict: true, exactOptionalPropertyTypes: true, skipLibCheck: false, declaration: true, noEmit: false, emitDeclarationOnly: true,
          outDir: "out", ...(sideEffectImports ? { noUncheckedSideEffectImports: true } : {}), module: moduleName, moduleResolution: resolution, target: "ES2022", jsx: "react-jsx",
          lib: ["ES2022", "DOM", "DOM.Iterable"], types: [],
        },
        files: ["consumer.ts"],
      }),
    );
    const compiled = spawnSync(process.execPath, [tsc, "-p", "."], { cwd: consumerRoot, encoding: "utf8" });
    if (compiled.status !== 0) problems.push(`a strict consumer does not compile under ${compiler} with ${resolution} resolution:\n${compiled.stdout}${compiled.stderr}`);
    else console.log(`a strict consumer compiles under ${compiler} with ${resolution} resolution`);
  }
  if (clientFile) flightCheck(consumerRoot);
}

/* The installed package under the test runners. The configuration and setup
   files are the README's fenced blocks, taken by the file name in their info
   string; only the consumer test is written besides. */
/* Core's lines serve core and the packages that draw with it; charts must work without core and
   gives its own in full; schedule draws with both, so it takes both, and a file both name (the
   setup file) is the two blocks one after the other, as its README says. */
const readmes = (name === "@umriss-ui/charts" ? ["."] : name === "@umriss-ui/schedule" ? ["../core", "../charts"] : ["../core"]).map((dir) => join(dir, "README.md"));
const runnerRoot = join(scratch, "runners");
install(runnerRoot);
{
  /* The tools and the libraries a test imports come from the workspace; React
     and React DOM are the package's own, so that there is one copy of each. */
  for (const tool of ["vitest", "jest", "jest-environment-jsdom", "@babel", "@testing-library"]) {
    mkdirSync(dirname(join(runnerRoot, "node_modules", tool)), { recursive: true });
    symlinkSync(resolve("..", "..", "node_modules", tool), join(runnerRoot, "node_modules", tool));
  }
  for (const react of ["react", "react-dom"]) symlinkSync(resolve("node_modules", react), join(runnerRoot, "node_modules", react));

  const written = new Set<string>();
  for (const readme of readmes) {
    for (const block of readFileSync(readme, "utf8").matchAll(/^```\S+ (\S+)\n([\s\S]*?)^```$/gm)) {
      const file = join(runnerRoot, block[1]!);
      /* Configuration files are identical in both READMEs; only the setup file differs and is appended. */
      if (written.has(file) && block[1] !== "umriss.setup.js") continue;
      (written.has(file) ? appendFileSync : writeFileSync)(file, block[2]!);
      written.add(file);
    }
  }
  copyFileSync(join("tests-consumer", `${name.slice(SCOPE.length)}.test.jsx`), join(runnerRoot, "consumer.test.jsx"));

  const runners: [string, string[]][] = [
    ["Vitest", [resolve("..", "..", "node_modules", "vitest", "vitest.mjs"), "run"]],
    ["Jest", [resolve("..", "..", "node_modules", "jest", "bin", "jest.js")]],
  ];
  for (const [runner, args] of runners) {
    const run = spawnSync(process.execPath, args, { cwd: runnerRoot, encoding: "utf8", env: { ...process.env, CI: "1" } });
    if (run.status !== 0) problems.push(`the consumer test fails under ${runner} with the README's files:\n${run.stdout}${run.stderr}`);
  }
}

/* The public packages release in step under one number, and each umriss peer
   follows it (`distRules.ts`). */
{
  const own = JSON.parse(readFileSync("package.json", "utf8")) as {
    version: string;
    engines?: Record<string, string>;
    peerDependencies?: Record<string, string>;
  };
  problems.push(...manifestProblems(own));
  const versions = readdirSync("..").flatMap((dir) => {
    try {
      const other = JSON.parse(readFileSync(join("..", dir, "package.json"), "utf8")) as { name: string; version: string; private?: boolean };
      return other.private ? [] : [`${other.name} ${other.version}`];
    } catch {
      return [];
    }
  });
  if (new Set(versions.map((line) => line.split(" ")[1])).size > 1) {
    problems.push(`the public packages carry more than one version:\n${versions.map((line) => `  ${line}`).join("\n")}`);
  }
  problems.push(...peerProblems(own.version, own.peerDependencies));
}

/* The changelog's section of this version follows the rules of `distRules.ts`. */
problems.push(...changelogProblems(version, readFileSync(join(built, "CHANGELOG.md"), "utf8")));

/* A calculation written in a Server Component, rendered the way React's Flight
   renderer does (`scripts/flight/`): the server half runs under the
   `react-server` condition with the client file as a client reference, the
   client half decodes its payload against the built client file. */
function flightCheck(root: string) {
  const here = resolve("../../scripts/flight");
  for (const file of readdirSync(here)) copyFileSync(join(here, file), join(root, file));
  writeFileSync(join(root, "register.mjs"), `import { register } from "node:module";\nregister("./loader.mjs", import.meta.url);\n`);
  symlinkSync(resolve("node_modules", "react-dom"), join(root, "node_modules", "react-dom"));
  symlinkSync(resolve("../../node_modules", "react-server-dom-webpack"), join(root, "node_modules", "react-server-dom-webpack"));
  const run = (args: string[], input?: Buffer) =>
    spawnSync(process.execPath, args, { cwd: root, input, env: { ...process.env, NODE_ENV: "development" }, maxBuffer: 1 << 26 });
  const render = (page: string) => {
    const payload = run(["--conditions", "react-server", "--import", "./register.mjs", "server.mjs", page]);
    if (payload.status !== 0) return { html: "", error: `the Flight server failed:\n${payload.stderr}` };
    const html = run(["--import", "./register.mjs", "client.mjs", join(dist, clientFile!), join(root, "passthrough.client.js")], payload.stdout);
    return { html: String(html.stdout), error: String(html.stderr) };
  };
  const costing = render("costing");
  const missing = ["Costing", "Direct material", "Material cost", "Production cost", "Net offer price", "1,840"].filter((text) => !costing.html.includes(text));
  if (costing.error || missing.length > 0) {
    problems.push(`a calculation written in a Server Component does not render through Flight${costing.error ? `:\n${costing.error}` : ""}${missing.length > 0 ? `\nits HTML lacks: ${missing.join(", ")}` : ""}`);
  }
  const passed = render("passed");
  if (!passed.error.includes("stands only directly inside a <Calculation>")) {
    problems.push(`a tree passed through a client component does not fail with the calculation's error; it gave:\n${passed.error || passed.html.slice(0, 300)}`);
  }
}

/* An import that uses nothing must cost next to nothing. */
for (const file of entries) {
  const { gzipped, kept } = await residueOf(join(built, file));
  console.log(`${file}: residue ${gzipped} B gzipped (budget ${RESIDUE_BUDGET_BYTES} B)`);
  if (gzipped > RESIDUE_BUDGET_BYTES) {
    problems.push(
      `${file}: an import that uses nothing leaves ${gzipped} B gzipped, over ${RESIDUE_BUDGET_BYTES} B; kept top-level statements, largest first:\n` +
        kept.slice(0, 15).map((statement) => `  ${statement.bytes} B  ${statement.text.slice(0, 120)}`).join("\n"),
    );
  }
}

if (problems.length > 0) fail(problems.join("\n"));
if (process.env.PACK_DESTINATION) {
  mkdirSync(process.env.PACK_DESTINATION, { recursive: true });
  copyFileSync(tarball, join(process.env.PACK_DESTINATION, basename(tarball)));
}
console.log(
  clientFile
    ? `dist/${entry} runs on a server and dist/${clientFile} follows ADR-0021; a calculation written in a Server Component renders through Flight`
    : `dist/${entry} and dist/${stylesheet} follow ADR-0021; ${entries.size} entr${entries.size === 1 ? "y begins" : "ies begin"} with "use client"`,
);
