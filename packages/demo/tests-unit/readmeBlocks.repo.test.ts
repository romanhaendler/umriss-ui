/* Every TypeScript block of a README is checked against the packages' sources,
   strictly. A block is often a fragment: a name it uses without declaring, a
   module of the application it imports and a line that is only an ellipsis are
   its reader's and pass as `any`. A name that a package exports is imported for
   the block, so its props are still checked. Everything else must be right. */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const PACKAGES = ["core", "charts", "table", "schedule", "calculation", "dashboard", "alarms"];
const ENTRIES: Record<string, string> = {
  ...Object.fromEntries(PACKAGES.map((name) => [`@umriss-ui/${name}`, `packages/${name}/src/index.ts`])),
  "@umriss-ui/core/wording/de": "packages/core/src/lib/language/de.ts",
  "@umriss-ui/charts/wording/de": "packages/charts/src/wording/de.ts",
};

const blocks = [".", ...PACKAGES.map((name) => `packages/${name}`)].flatMap((folder) => {
  const readme = `${folder}/README.md`;
  const text = readFileSync(ROOT + readme, "utf8");
  return [...text.matchAll(/^([ \t]*)```tsx?\b[^\n]*\n([\s\S]*?)^\1```/gm)].map((match) => ({
    at: `${readme}:${text.slice(0, match.index).split("\n").length}`,
    /* Inside core's own folder, which has react and vitest beside it. */
    file: `${ROOT}packages/core/readme-block-${readme.replace(/\W/g, "-")}-${match.index}.tsx`,
    code: match[2] ?? "",
  }));
});

function compile(sources: Map<string, string>): ts.Program {
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    moduleDetection: ts.ModuleDetectionKind.Force,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    noUncheckedIndexedAccess: true,
    skipLibCheck: true,
    noEmit: true,
    allowImportingTsExtensions: true,
    types: ["vite/client", "node"],
    typeRoots: [`${ROOT}packages/core/node_modules/@types`, `${ROOT}packages/core/node_modules`],
    paths: Object.fromEntries(Object.entries(ENTRIES).map(([name, entry]) => [name, [ROOT + entry]])),
  };
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile } = host;
  host.fileExists = (file) => sources.has(file) || fileExists(file);
  host.readFile = (file) => sources.get(file) ?? readFile(file);
  return ts.createProgram([...sources.keys()], options, host);
}

function check(sources: Map<string, string>): readonly ts.Diagnostic[] {
  const program = compile(sources);
  return [...sources.keys()].flatMap((file) => {
    const source = program.getSourceFile(file);
    return [...program.getSyntacticDiagnostics(source), ...program.getSemanticDiagnostics(source)];
  });
}

/* The names each entry, and React, exports; the first one naming a name wins. */
function exportedNames(): Map<string, string> {
  const probe = `${ROOT}packages/core/readme-block-probe.tsx`;
  const specifiers = [...Object.keys(ENTRIES), "react"];
  const program = compile(new Map([[probe, specifiers.map((name, i) => `import * as m${i} from "${name}";`).join("\n")]]));
  const checker = program.getTypeChecker();
  const names = new Map<string, string>();
  program.getSourceFile(probe)!.statements.forEach((statement, i) => {
    const module = checker.getSymbolAtLocation((statement as ts.ImportDeclaration).moduleSpecifier);
    if (!module) throw new Error(`no entry ${specifiers[i]}`);
    for (const { name } of checker.getExportsOfModule(module)) if (!names.has(name)) names.set(name, specifiers[i]!);
  });
  return names;
}

const UNKNOWN_NAME = new Set([2304, 2552, 18004, 2503]);
const message = (diagnostic: ts.Diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, " ");

describe("the README code blocks", () => {
  it("compile against the sources", () => {
    /* A line that is only an ellipsis stands for the props left out. */
    const bare = new Map(blocks.map((block) => [block.file, block.code.replace(/^(\s*)…$/gm, "$1{...({} as any)}")]));
    const exported = exportedNames();
    const added = new Map<string, Set<string>>();
    /* Blocks using a name of the reader's: a callback handed to it has no type to take. */
    const fragments = new Set<string>();
    for (const diagnostic of check(bare)) {
      const name = /(?:name|property) '(\w+)'/.exec(message(diagnostic))?.[1];
      if (!diagnostic.file || !UNKNOWN_NAME.has(diagnostic.code) || !name) continue;
      const from = exported.get(name);
      const lines = added.get(diagnostic.file.fileName) ?? new Set();
      /* A hook of the reader's may be given type arguments, so it is declared generic. */
      const stub = /^use[A-Z]/.test(name) ? `declare function ${name}<A = any, B = any>(...args: any[]): any;` : `declare const ${name}: ${new RegExp(`\\buse\\w+\\(${name}\\b`).test(diagnostic.file.text) ? "any[]" : "any"};`;
      if (!from) fragments.add(diagnostic.file.fileName);
      added.set(diagnostic.file.fileName, lines.add(from ? `import { ${name} } from "${from}";` : `${stub}\ntype ${name} = any;`));
    }
    /* Appended, so that the lines keep their numbers. */
    const whole = new Map([...bare].map(([file, code]) => [file, `${code}\n${[...(added.get(file) ?? [])].join("\n")}`]));
    const failures = check(whole)
      .filter((diagnostic) => !((diagnostic.code === 7006 || diagnostic.code === 7031) && fragments.has(diagnostic.file!.fileName)))
      /* A module that is not umriss's is the application's own. */
      .filter((diagnostic) => !(diagnostic.code === 2307 && /module '(\.|@\/)/.test(message(diagnostic))))
      .map((diagnostic) => {
        const block = blocks.find((candidate) => candidate.file === diagnostic.file?.fileName);
        const line = diagnostic.file!.getLineAndCharacterOfPosition(diagnostic.start!).line + 1;
        return `${block?.at} +${line} TS${diagnostic.code}: ${message(diagnostic)}`;
      });
    expect(blocks.length).toBeGreaterThan(20);
    expect(failures).toEqual([]);
  });
});
