/* The demo as text for a coding agent: `llms.txt` and `llms-full.txt`.

   Nothing here is written twice. The pages come from the outline, the tables
   from the same `props.json` the demo renders, the examples from the same files
   through the same string function (`displaySource`), the
   scenarios from theirs. So the text an agent reads is
   the demo a person reads, one medium over - and it cannot drift from it
   without the demo drifting too.

   Two files, as llmstxt.org proposes. `llms.txt` is the index: the package, its
   pages with one line and a link each. `llms-full.txt` is every page in full.
   The full text also travels inside the npm package as `docs/llms-full.md`, so
   that an agent reads the documentation of the version that is installed and
   not of whatever the site shows today.

   It runs in Node (`demo/props.ts`, after the props tables), which is why the
   imports carry their extensions and nothing here touches Vite or React. */

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Marked, type Tokens } from "marked";
import ts from "typescript";
import { ADR_0032, SCENARIOS, addressOfPlace, addresses, keyboardAnchor, keysOfText, twinOfPlace } from "../outline.ts";
import type { Moved, Rubric, Page } from "../outline.ts";
import type { Forwarder } from "./site.ts";
import { escapeText } from "./escape.ts";
import { byRank, parseFileName, parseScenarioName } from "./fileName.ts";
import { pageTitle } from "./title.ts";
import { displaySource } from "./source.ts";
import type { TypeEntry } from "./propsReader.ts";
import { installCommand, type InstallManifest } from "./install.ts";
import { SITE } from "../address.ts";
import { PACKAGES } from "../packages.ts";
import { apiHtml, apiMarkdown, apiSection, propsOnPage, PROPS_ON_PAGE_TITLE, fencedCode as fenced, markdownCell as cell, markdownCode as code } from "./apiTable.ts";
import { referenceHtml, referenceMarkdown, type ReferenceTable } from "./referenceTable.ts";
import { adrLinks } from "./props.ts";
import { exportedDeclarations } from "./exportDocs.ts";
import { apiMd } from "./apiMd.ts";
import { apiIndexHtml, apiIndexMarkdown, apiIndexModel, linkedNames, type ApiIndexModel, type Mention } from "./apiIndex.ts";
import { ADR_HOME, linkAdrs, linkApiNames, linkReferences, outlineTexts } from "./references.ts";
import { exportEntries, plain, propEntries, referenceEntries, searchEntries, type PropsOfPage, type SearchEntry } from "../search.ts";

export interface LlmsJob {
  /** The package's directory: `package.json` and `demo/` are read there. */
  packageDir: string;
  outline: readonly Rubric[];
  /** The generated props tables - what `generateProps` just wrote. */
  tables: Readonly<Record<string, TypeEntry>>;
  /** The page ids that changed (`MOVED` in the outline): each gets a
      forwarder on the site. */
  moved?: Moved;
  /** The reference tables a page carries after its examples, by page id -
      core's Language page has its wording (`demo/tooling/languageTables.ts`). */
  references?: Readonly<Record<string, readonly ReferenceTable[]>>;
}

interface Manifest extends InstallManifest {
  version: string;
  description: string;
  place: string;
}

interface ExampleText {
  pageId: string;
  id: string;
  rank: number;
  title: string;
  lead?: string;
  source: string;
}

interface ScenarioText {
  id: string;
  rank: number;
  title: string;
  lead: string;
  callouts: readonly string[];
  /** Page ids of this demo, or `{ name, page }` of a neighbour. */
  builtFrom: readonly (string | { name: string; page: string })[];
  source: string;
}

/* ------------------------------------------------------------------ */
/* Reading the demo from disk                                          */
/* ------------------------------------------------------------------ */

/* What `readExamples` takes from the running module, read from the text
   instead: every title and lead is one line in the workspace, and a
   form this does not read throws rather than being guessed at. The scenarios'
   lists are read by the compiler. */
const TITLE = /^export const title = ("(?:[^"\\]|\\.)*");$/m;
const LEAD = /^export const lead =\s*("(?:[^"\\]|\\.)*");$/m;

function titleOf(path: string, raw: string): string {
  const title = TITLE.exec(raw);
  if (title === null) throw new Error(`\`${path}\` has no \`export const title = "…";\` on one line.`);
  return JSON.parse(title[1]!) as string;
}

function leadOf(raw: string): string | undefined {
  const lead = LEAD.exec(raw);
  return lead === null ? undefined : (JSON.parse(lead[1]!) as string);
}

/** An exported literal - strings, arrays, objects - read by the compiler
    rather than by a pattern: a callout may well hold a comma and a colon. */
function literalOf(path: string, name: string, raw: string): unknown {
  const file = ts.createSourceFile(path, raw, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const value = (node: ts.Expression): unknown => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) return value(node.expression);
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(value);
    if (ts.isObjectLiteralExpression(node)) {
      return Object.fromEntries(
        node.properties.map((property) => {
          if (!ts.isPropertyAssignment(property)) throw new Error(`\`${path}\`'s \`${name}\` holds \`${property.getText()}\`, which is no literal.`);
          return [property.name.getText().replace(/^["']|["']$/g, ""), value(property.initializer)];
        }),
      );
    }
    throw new Error(`\`${path}\`'s \`${name}\` holds \`${node.getText()}\`, which is no literal.`);
  };
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const one of statement.declarationList.declarations) {
      if (ts.isIdentifier(one.name) && one.name.text === name && one.initializer !== undefined) return value(one.initializer);
    }
  }
  return undefined;
}

function readExample(demoDir: string, file: string, packageName: string): ExampleText {
  const path = `./examples/${file}`;
  const raw = readFileSync(join(demoDir, "examples", file), "utf8");
  const { pageId, id, rank } = parseFileName(path);
  const lead = leadOf(raw);
  return {
    pageId,
    id,
    rank,
    title: titleOf(path, raw),
    ...(lead === undefined ? {} : { lead }),
    source: displaySource(raw, packageName),
  };
}

function readScenario(demoDir: string, file: string, packageName: string): ScenarioText {
  const path = `./scenarios/${file}`;
  const raw = readFileSync(join(demoDir, "scenarios", file), "utf8");
  const { id, rank } = parseScenarioName(path);
  return {
    id,
    rank,
    title: titleOf(path, raw),
    lead: leadOf(raw) ?? "",
    callouts: (literalOf(path, "callouts", raw) ?? []) as string[],
    builtFrom: (literalOf(path, "builtFrom", raw) ?? []) as ScenarioText["builtFrom"],
    source: displaySource(raw, packageName),
  };
}

function listScenarios(demoDir: string): string[] {
  const root = join(demoDir, "scenarios");
  return existsSync(root) ? readdirSync(root).filter((name) => name.endsWith(".tsx")) : [];
}

function listExamples(demoDir: string): string[] {
  const root = join(demoDir, "examples");
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((folder) =>
      readdirSync(join(root, folder.name))
        .filter((name) => name.endsWith(".tsx"))
        .map((name) => `${folder.name}/${name}`),
    );
}

/* ------------------------------------------------------------------ */
/* What a text names as code                                           */
/* ------------------------------------------------------------------ */

/** Does a text mention `name` as code? Only code counts: fenced blocks and
    inline spans, where a page's import line, its tables, its examples and its
    texts' backticks stand. An export called `format` is not named by the
    English word in a sentence. The code is taken out once per text. */
function mentionsOf(text: string): (name: string) => boolean {
  const codeOnly = (text.match(/^(`{3,})[^\n]*\n[\s\S]*?^\1$|`[^`\n]+`|``[^\n]+?``/gm) ?? []).join("\n");
  return (name) => new RegExp(`(^|[^\\w$])${name.replace(/\$/g, "\\$")}($|[^\\w$])`).test(codeOnly);
}

/** The names a text never mentions as code - the completeness guard's
    question. */
export function missingFrom(text: string, names: readonly string[]): string[] {
  const mentions = mentionsOf(text);
  return names.filter((name) => !mentions(name));
}

/* ------------------------------------------------------------------ */
/* The two texts                                                       */
/* ------------------------------------------------------------------ */

/** A place (`/gauge`, `#/gauge/basic`, `/scenarios/watch`) as the absolute
    address under the package's homepage - the format is `outline.ts`'s. */
function urlOf(homepage: string, place: string): string {
  return homepage + addressOfPlace(place).slice(1);
}

function pageUrl(manifest: Manifest, page: Page): string {
  return urlOf(manifest.place, `/${page.id}`);
}

/** The absolute address of a place's Markdown twin - the format is
    `outline.ts`'s too. */
function twinUrl(homepage: string, place: string): string {
  return homepage + twinOfPlace(place).slice(1);
}

/* ------------------------------------------------------------------ */
/* The site's pages                                                    */
/* ------------------------------------------------------------------ */

/** One prerendered page of the site: what a search engine reads before the
    demo starts (ADR-0037). */
export interface SitePage {
  /** Below the package's directory on the site: `""` for the front page,
      `gauge/` for a page. */
  path: string;
  url: string;
  /** The page's name, or the package's on the front page. */
  name: string;
  title: string;
  /** Plain text - the page's sentence without its marks. */
  description: string;
  /** What stands in `#root` until the demo replaces it. */
  html: string;
  /** The absolute address of the page's Markdown twin, which its head
      announces. */
  twin: string;
}

/** A page's Markdown twin, below the package's
    directory on the site: `gauge.md`, `index.md` for the scenarios page. */
export interface Twin {
  path: string;
  text: string;
}

/** The Markdown this file writes, as HTML. Headings are lifted by `lift`
    levels, so that a page's `###` becomes the document's `h1`; a heading
    named in `anchors` carries that id, so that an example's or a scenario's
    address points at it; a `#/page` link becomes that page's address; markup
    written in a text is shown, never passed through. */
function markdownToHtml(markdown: string, homepage: string, lift: number, anchors: ReadonlyMap<string, string> = new Map()): string {
  const marked = new Marked({
    renderer: {
      html: ({ text }: Tokens.HTML | Tokens.Tag) => escapeText(text),
      heading({ tokens, depth, text }: Tokens.Heading) {
        const id = anchors.get(text);
        return `<h${depth}${id === undefined ? "" : ` id="${id}"`}>${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
    },
    walkTokens(token) {
      if (token.type === "heading") token.depth = Math.max(1, token.depth - lift);
      if (token.type === "link" && token.href.startsWith("#/")) token.href = urlOf(homepage, token.href);
    },
  });
  return (marked.parse(markdown, { async: false }) as string).trim();
}

/** The same Markdown as a page's twin: headings lifted by `lift` levels, so
    that the page's name is the `#`; `header` under that name; every `#/page`
    link absolute, so that the text still leads somewhere once it is copied
    out. Lifted token by token rather than line by line - an example's source
    may well hold a line that begins with `#`. A type's `#type-<Name>` on the
    page itself leads to that anchor of the page's HTML (`place`), where it
    stands as an id. */
function markdownTwin(markdown: string, homepage: string, lift: number, header: string, place = ""): string {
  const body = new Marked()
    .lexer(markdown.trim())
    .map((token) => {
      if (token.type === "heading") return token.raw.replace(/^#+/, "#".repeat(Math.max(1, token.depth - lift)));
      if (token.type === "code") return token.raw;
      return token.raw
        .replace(/\]\((#\/[^)\s]*)\)/g, (_, href: string) => `](${urlOf(homepage, href)})`)
        .replace(/\]\(#(type-[^)\s]*)\)/g, (_, anchor: string) => `](${urlOf(homepage, `${place}/${anchor}`)})`);
    })
    .join("");
  const [name, ...rest] = body.trim().split("\n");
  return `${[name, "", header, ...rest].join("\n")}\n`;
}

/* ------------------------------------------------------------------ */
/* One package's texts, part by part                                   */
/* ------------------------------------------------------------------ */

type Outline = ReturnType<typeof outlineTexts>;

/** Where a part of the full text stands in `parts`, and the spans in it that a
    site page takes as HTML instead of Markdown. */
interface Spliced {
  from: number;
  to: number;
  html: string;
}

/** Where each page's part of the full text begins and ends - the site's
    pages are cut from it, so they cannot say anything else. The API section
    and the reference tables are the parts a site page does not take as
    Markdown: it carries the HTML the app mounts, written from the same
    model. */
interface Cut {
  page?: Page;
  from: number;
  to: number;
  spliced?: readonly Spliced[];
}

/** What every part of one package's texts reads. */
interface Run {
  manifest: Manifest;
  outline: Outline;
  pages: readonly Page[];
  examples: readonly ExampleText[];
  scenarios: readonly ScenarioText[];
  tables: Readonly<Record<string, TypeEntry>>;
  references: Readonly<Record<string, readonly ReferenceTable[]>>;
  install: string;
  fullUrl: string;
  /** A neighbour's page address on the site. */
  neighbour: (packageName: string, pageId: string) => string;
}

/** `llms.txt`: the package, its scenarios and its pages with one line and a
    link each. */
function pageIndex({ manifest, outline, scenarios, install, fullUrl }: Run): string {
  return [
    `# ${manifest.name}`,
    "",
    `> ${manifest.description}`,
    "",
    `Version ${manifest.version}. Install with \`${install}\`. Each link below leads to that page as Markdown. Every page below in full - its examples' source, its props tables generated from the code, and what it deliberately does not do - stands in one file: [llms-full.txt](${fullUrl}). The npm package carries the same text for the installed version as \`docs/llms-full.md\`; prefer that one when the package is installed.`,
    "",
    ...(scenarios.length === 0
      ? []
      : [
          "## Scenarios",
          "",
          "Composed, realistic screens built from the package.",
          "",
          ...scenarios.map((scenario) => `- [${scenario.title}](${twinUrl(manifest.place, `/${SCENARIOS}/${scenario.id}`)}#${slug(scenario.title)}): ${scenario.lead}`),
          "",
        ]),
    ...outline.flatMap((rubric) => [
      `## ${rubric.name}`,
      "",
      rubric.sentence,
      "",
      ...rubric.pages.map((page) => `- [${page.name}](${twinUrl(manifest.place, `/${page.id}`)}): ${page.sentence}`),
      "",
    ]),
    /* llmstxt.org: what a reader short of room may skip. */
    "## Optional",
    "",
    `- [Every page in full](${fullUrl}): the whole documentation in one file, examples' source and props tables included.`,
    "",
  ].join("\n");
}

/** The full text's opening lines. */
function fullHead({ manifest, install }: Run): string[] {
  return [
    `# ${manifest.name} ${manifest.version}`,
    "",
    `> ${manifest.description}`,
    "",
    `Install with \`${install}\`. This text is generated from the package's demo: every page with its import line, its examples - the source exactly as it runs, with the package name where the demo imports its own source - its props tables generated from the code, and what it deliberately does not do.`,
  ];
}

/** The scenarios' section of the full text. */
function scenariosSection({ manifest, scenarios, pages }: Run, parts: string[]): Cut {
  const from = parts.length;
  parts.push("", "## Scenarios", "", "Composed, realistic screens built from the package. A numbered mark on the screen is an element with `data-callout`.");
  for (const scenario of scenarios) {
    parts.push("", `### ${scenario.title}`, "", scenario.lead);
    if (scenario.callouts.length > 0) parts.push("", scenario.callouts.map((text, i) => `${i + 1}. ${text}`).join("\n"));
    const built = scenario.builtFrom.map((entry) => {
      if (typeof entry !== "string") return entry.name;
      return pages.find((page) => page.id === entry)?.name ?? entry;
    });
    parts.push("", `Built from: ${built.join(", ")}.`);
    // A page of another package is in the screen only if that package is installed beside this one.
    const others = [...new Set(scenario.builtFrom.flatMap((entry) => (typeof entry === "string" ? [] : [entry.page.split("#")[0]!])))];
    if (others.length > 0) {
      parts.push("", "Install the packages it is built from with:", "", fenced("sh", `npm install ${[manifest.name, ...others].join(" ")}`));
    }
    parts.push("", fenced("tsx", scenario.source));
  }
  return { from, to: parts.length };
}

/** A page's examples, with their leads. */
function examplesSection({ examples }: Run, parts: string[], page: Page): void {
  const own = examples.filter((example) => example.pageId === page.id);
  parts.push("", "#### Examples");
  if (own.length === 0) parts.push("", "There is no example for this page yet. The tables below are complete all the same - they come from the source.");
  for (const example of own) {
    parts.push("", `##### ${example.title}`);
    if (example.lead !== undefined) parts.push("", example.lead);
    parts.push("", fenced("tsx", example.source));
  }
}

/** A page's props tables as text - the API section, and the rows its examples
    use where it has no table of its own - each with its HTML for the site. */
function propsSection({ pages, tables }: Run, parts: string[], page: Page, spliced: Spliced[], propsOfPages: PropsOfPage[]): void {
  if (page.types.length > 0) {
    parts.push("", "#### API");
    const section = apiSection(page, pages, tables);
    propsOfPages.push({ pageId: page.id, tables: section.tables });
    const at = parts.length;
    for (const block of apiMarkdown(section)) parts.push("", block);
    spliced.push({ from: at, to: parts.length, html: apiHtml(section) });
  }
  /* A page without a table of its own: the rows its examples use. */
  const cut = { tables: propsOnPage(page, pages, tables), definitions: [] };
  if (cut.tables.length > 0) {
    parts.push("", `#### ${PROPS_ON_PAGE_TITLE}`);
    const at = parts.length;
    for (const block of apiMarkdown(cut)) parts.push("", block);
    spliced.push({ from: at, to: parts.length, html: apiHtml(cut) });
  }
}

/** One page's section of the full text: its import line, examples, reference
    tables, alternatives, keys, accessibility, props and limits. */
function pageSection(run: Run, parts: string[], page: Page, propsOfPages: PropsOfPage[]): Cut {
  const { manifest, pages, references, install, neighbour } = run;
  const from = parts.length;
  parts.push("", `### ${page.name}`, "", page.sentence);
  if (page.body === "api-index") {
    parts.push("", `Demo page: ${pageUrl(manifest, page)}`, "", "");
    return { page, from, to: parts.length, spliced: [{ from: parts.length - 2, to: parts.length, html: "" }] };
  }
  if (page.exports.length > 0) parts.push("", fenced("ts", `import { ${page.exports.join(", ")} } from "${manifest.name}";`));
  if (page.installs === true) parts.push("", fenced("sh", install));
  parts.push("", `Demo page: ${pageUrl(manifest, page)}`);
  if (page.about !== undefined) parts.push("", page.about.join("\n\n"));

  examplesSection(run, parts, page);

  const spliced: Spliced[] = [];
  for (const table of references[page.id] ?? []) {
    parts.push("", `#### ${table.title}`);
    const at = parts.length;
    parts.push("", referenceMarkdown(table));
    spliced.push({ from: at, to: parts.length, html: referenceHtml(table) });
  }

  if (page.alternatives !== undefined) {
    parts.push("", "#### When to use something else", "", page.alternatives.map(({ when, use }) => `- ${when} → ${pages.find((one) => one.id === use)?.name ?? use}`).join("\n"));
  }
  if (page.keys !== undefined || page.keysOf !== undefined) parts.push("", "#### Keyboard");
  if (page.keys !== undefined) {
    parts.push("", "| Key | Action |", "|---|---|", ...page.keys.map(({ key, action }) => `| ${cell(code(key))} | ${cell(action)} |`));
  }
  if (page.keysOf !== undefined) parts.push("", keysOfText(page.keysOf, pages, neighbour));
  if (page.accessibility !== undefined) parts.push("", "#### Accessibility", "", page.accessibility.join("\n\n"));

  propsSection(run, parts, page, spliced, propsOfPages);

  if (page.limits !== undefined) {
    parts.push("", "#### Known limits", "", page.limits.map((text) => `- ${text}`).join("\n"), "", `What umriss deliberately does not build, and why: [ADR-0032](${ADR_0032}).`);
  }
  return { page, from, to: parts.length, spliced };
}

/** The API index: every export, and on each the pages that name it in code
    - their import line, examples and prose, or the scenarios; not their
    tables, and not the index itself. Fills the index's place in `parts`. */
function apiIndexOf({ manifest, pages, tables }: Run, packageDir: string, link: (text: string) => string, parts: string[], cuts: readonly Cut[], indexAt: Spliced): ApiIndexModel {
  const textOf = ({ from, to, spliced = [] }: Cut) =>
    parts.slice(from, to).filter((_, i) => !spliced.some((one) => from + i >= one.from && from + i < one.to)).join("\n");
  const readers = cuts
    .filter((cut) => cut.page?.body === undefined)
    .map((cut) => ({
      mention: cut.page === undefined ? { name: "Scenarios", href: "#/" } : { name: cut.page.name, href: `#/${cut.page.id}` },
      mentions: mentionsOf(textOf(cut)),
    }));
  const usedOn = (name: string): Mention[] => readers.filter((one) => one.mentions(name)).map((one) => one.mention);
  /* Their comments are a reader's text now, their ADR numbers links. */
  const exports = exportedDeclarations(packageDir).map((one) => ({
    ...one,
    description: link(one.description),
    params: one.params.map((param) => ({ ...param, text: link(param.text) })),
    ...(one.returns === undefined ? {} : { returns: link(one.returns) }),
    ...(one.deprecated === undefined ? {} : { deprecated: link(one.deprecated) }),
  }));
  const apiIndex = apiIndexModel({ packageName: manifest.name, exports, pages, entries: tables, usedOn, values: pages.find((page) => page.body === "api-index")!.values });
  parts[indexAt.to - 1] = apiIndexMarkdown(apiIndex).join("\n\n");
  indexAt.html = apiIndexHtml(apiIndex);
  return apiIndex;
}

/** The site's pages and the Markdown twins, cut from the full text. Every
    page links every other, under its rubric - with no links from elsewhere
    (search-visibility, "only our own"), the links between our own pages are
    what a crawler walks. */
function sitePagesOf(run: Run, parts: readonly string[], cuts: readonly Cut[]): { sitePages: SitePage[]; twins: Twin[] } {
  const { manifest, outline, pages, examples, scenarios, references, install, fullUrl } = run;
  const home = manifest.place;
  /* Written at a page's heading levels: `###` is the page, so `####` is h2. */
  const everyPage = [
    `#### Every page of ${manifest.name}`,
    "",
    ...outline.flatMap((rubric) => [`##### ${rubric.name}`, "", ...rubric.pages.map((page) => `- [${page.name}](${pageUrl(manifest, page)})`), ""]),
  ].join("\n");
  /* The landing's head as the app shows it: the npm name, the install
     command as a block, and the page to start with from the one list. */
  const startId = PACKAGES.find((one) => one.npm === manifest.name)?.start;
  const start = pages.find((page) => page.id === startId);
  /* The scenarios page's own text: the package, and the scenarios' cut. */
  const front = [
    `# ${manifest.name}`,
    "",
    manifest.description,
    "",
    fenced("sh", install),
    ...(start === undefined ? [] : ["", `[Start with ${start.name} →](${pageUrl(manifest, start)})`]),
    ...cuts.filter((cut) => cut.page === undefined).map((cut) => parts.slice(cut.from, cut.to).join("\n")),
  ].join("\n");
  /* What a twin says under its name: what it is part of, and where the rest
     stands. */
  const header = (url: string) =>
    `> Package \`${manifest.name}\`, version ${manifest.version}. Demo page: <${url}>. Every page in one line: [llms.txt](${home}llms.txt); every page in full: [llms-full.txt](${fullUrl}).`;
  const twins: Twin[] = [{ path: twinOfPlace("").slice(1), text: markdownTwin(front, home, 0, header(home)) }];
  const sitePages: SitePage[] = [
    {
      path: "",
      url: home,
      name: manifest.name,
      title: pageTitle(manifest),
      description: manifest.description,
      twin: twinUrl(home, ""),
      html: markdownToHtml(
        [
          front,
          "",
          ...outline.flatMap((rubric) => [
            `## ${rubric.name}`,
            "",
            rubric.sentence,
            "",
            ...rubric.pages.map((page) => `- [${page.name}](${pageUrl(manifest, page)}): ${page.sentence}`),
            "",
          ]),
        ].join("\n"),
        home,
        0,
        new Map(scenarios.map((scenario) => [scenario.title, scenario.id])),
      ),
    },
    ...cuts.flatMap(({ page, from, to, spliced = [] }) => {
      if (page === undefined) return [];
      /* The twin is the cut as it stands in the full text, without the list
         of every page: that is for a crawler, and an agent has `llms.txt`. */
      twins.push({ path: twinOfPlace(`/${page.id}`).slice(1), text: markdownTwin(parts.slice(from, to).join("\n"), home, 2, header(pageUrl(manifest, page)), `/${page.id}`) });
      /* "Demo page: <this page>" is for the agent reading the full text; on
         the page itself it would point at itself. A reference table's heading
         carries the id the app gives it, and so do Keyboard - another page's
         keys link there -, Accessibility and Props on this page. */
      const anchors = new Map([
        ...examples.filter((example) => example.pageId === page.id).map((example) => [example.title, example.id] as const),
        ...(references[page.id] ?? []).map((table) => [table.title, table.anchor] as const),
        ["Keyboard", keyboardAnchor(page.id)] as const,
        ["Accessibility", `accessibility-${page.id}`] as const,
        [PROPS_ON_PAGE_TITLE, `props-${page.id}`] as const,
      ]);
      const html = (a: number, b: number, tail = "") =>
        markdownToHtml(`${parts.slice(a, b).filter((line) => !line.startsWith("Demo page: ")).join("\n")}${tail}`, home, 2, anchors);
      /* Markdown up to each spliced section, its HTML, and on. */
      let at = from;
      let body = "";
      for (const one of spliced) {
        body += `${html(at, one.from)}\n<div class="apiTables">${one.html}</div>\n`;
        at = one.to;
      }
      return [
        {
          path: addressOfPlace(`/${page.id}`).slice(1),
          url: pageUrl(manifest, page),
          name: page.name,
          title: pageTitle(manifest, page.name),
          description: plain(page.sentence),
          twin: twinUrl(home, `/${page.id}`),
          html: `${body}${html(at, to, `\n\n${everyPage}`)}`,
        },
      ];
    }),
  ];
  return { sitePages, twins };
}

/** A heading as the anchor a Markdown reader makes of it. */
const slug = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replace(/ /g, "-");

/** The full text as it travels in the npm package, read without any site: a
    link to another page of the package points at that page's heading in the
    same file, the one document it names (ADR-0032) at its file on GitHub, and
    a link to anything else keeps only its text. The "Demo page" lines name
    the site and go. Applied to the text after it is made, so that the site's
    pages and twins, cut from the unchanged text, keep their addresses. */
export function packagedText({ manifest, pages, scenarios }: Pick<Run, "manifest" | "pages" | "scenarios">, full: string): string {
  const own = manifest.place;
  const root = own.replace(/[^/]+\/$/, "");
  const adr = readdirSync(fileURLToPath(new URL("../../../../docs/adr/", import.meta.url))).find((name) => name.startsWith("0032-"));
  if (adr === undefined) throw new Error("docs/adr has no ADR-0032 file.");
  const adrAt = `${ADR_HOME.replace("/blob/main/", `/blob/${manifest.name.split("/")[1]}-v${manifest.version}/`)}${adr}`;
  /* The file's headings as the anchors a Markdown reader makes of them: a name
     taken again gets `-1`, `-2`. A heading is found by its line, so a page is
     its own `###`, not an earlier section of the same name. */
  const anchors = new Set<string>();
  const seen = new Map<string, number>();
  const byHeading = new Map<string, string>();
  let fence = false;
  for (const line of full.split("\n")) {
    if (line.startsWith("```")) fence = !fence;
    const match = fence ? null : /^(#{1,6}) (.+)$/.exec(line);
    if (match === null) continue;
    const base = slug(match[2]!);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const anchor = count === 0 ? base : `${base}-${count}`;
    anchors.add(anchor);
    if (!byHeading.has(line)) byHeading.set(line, anchor);
  }
  /* A place below this package's address, as the heading it names. */
  const heading = (place: string): string | undefined => {
    const [first, second] = place.split("/").filter((segment) => segment !== "");
    if (first === undefined || (first === SCENARIOS && second === undefined)) return byHeading.get("## Scenarios");
    if (first === SCENARIOS) {
      const scenario = scenarios.find((one) => one.id === second);
      return scenario === undefined ? undefined : byHeading.get(`### ${scenario.title}`);
    }
    const page = pages.find((one) => one.id === first);
    return page === undefined ? undefined : byHeading.get(`### ${page.name}`);
  };
  const linked = full
    .replace(/\n\nDemo page: [^\n]*\n/g, "\n")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (link, text: string, href: string) => {
      if (href.startsWith("#") && !href.startsWith("#/")) return anchors.has(href.slice(1)) ? link : text;
      const place = href.startsWith("#/") ? href.slice(2) : href.startsWith(own) ? href.slice(own.length) : undefined;
      if (place !== undefined) {
        const target = heading(place.split("#")[0]!);
        return target === undefined ? text : `[${text}](#${target})`;
      }
      if (href === ADR_0032) return `[${text}](${adrAt})`;
      return href.startsWith(root) ? text : link;
    });
  return onceEach(linked);
}

/** A reader of one file needs a type once: where a type section repeats an
    earlier one word for word, its heading stays - the anchors keep their
    numbers - and a link to the first stands under it. A type section runs
    from its `###### \`Name\`` to the next of those or to a higher heading;
    the group titles inside it are level 6 without code. */
function onceEach(text: string): string {
  const lines = text.split("\n");
  const names = new Map<string, number>();
  const first = new Map<string, string>();
  const out: string[] = [];
  let fence = false;
  let from: { heading: string; anchor: string; at: number } | undefined;
  const close = () => {
    if (from === undefined) return;
    const body = out.slice(from.at).join("\n").trim();
    const key = `${from.heading}\n${body}`;
    const earlier = first.get(key);
    if (earlier === undefined) first.set(key, from.anchor);
    else {
      const short = `Same as [${from.heading}](#${earlier}) above.`;
      if (short.length < body.length) out.splice(from.at, out.length, "", short, "");
    }
    from = undefined;
  };
  for (const line of lines) {
    if (line.startsWith("```")) fence = !fence;
    const match = fence ? null : /^(#{1,6}) (.+)$/.exec(line);
    if (match !== null) {
      const base = slug(match[2]!);
      const count = names.get(base) ?? 0;
      names.set(base, count + 1);
      const definition = match[1]!.length === 6 && match[2]!.startsWith("`");
      if (definition || match[1]!.length < 6) close();
      out.push(line);
      if (definition) from = { heading: match[2]!, anchor: count === 0 ? base : `${base}-${count}`, at: out.length };
      continue;
    }
    out.push(line);
  }
  close();
  return out.join("\n");
}

/** Both texts of one package, from its directory. Pure apart from reading. */
export function renderLlms({ packageDir, outline: written, tables, moved = {}, references = {} }: LlmsJob): {
  index: string;
  full: string;
  /** The full text as the npm package carries it: no address of the site. */
  packaged: string;
  pages: SitePage[];
  forwarders: Forwarder[];
  twins: Twin[];
  /** The package's search fragment. */
  search: SearchEntry[];
  /** The API index the app mounts, where the outline has one. */
  apiIndex?: ApiIndexModel;
} {
  const read = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")) as Omit<Manifest, "place">;
  /* A package's `homepage` is its README; `place` is where it stands on the
     site, below the site's address. */
  const manifest: Manifest = { ...read, place: `${SITE}${read.name.split("/")[1]}/` };
  const demoDir = join(packageDir, "demo");
  /* Every ADR number a text names, as a link to its file - as the shell
     shows the same texts (`references.ts`) - and every hook and function
     they name as code, as a link to its entry on the API index, where the
     outline has one (ADR-0044). The tables come linked. */
  const links = adrLinks();
  const indexed = written.some((rubric) => rubric.pages.some((page) => page.body === "api-index"));
  const linked = new Set(indexed ? linkedNames(exportedDeclarations(packageDir)) : []);
  const link = (text: string) => linkApiNames(linkAdrs(text, links), linked);
  const outline = outlineTexts(written, link);
  const examples = listExamples(demoDir)
    .map((file) => readExample(demoDir, file, manifest.name))
    .map((example) => (example.lead === undefined ? example : { ...example, lead: link(example.lead) }))
    .sort(byRank);
  const scenarios = listScenarios(demoDir)
    .map((file) => readScenario(demoDir, file, manifest.name))
    .map((scenario) => ({ ...scenario, lead: link(scenario.lead), callouts: scenario.callouts.map(link) }))
    .sort(byRank);

  const pages = outline.flatMap((rubric) => rubric.pages);
  for (const example of examples) {
    if (!pages.some((page) => page.id === example.pageId)) {
      throw new Error(`\`${example.pageId}/${example.id}\` is in a folder for which there is no page.`);
    }
  }

  const run: Run = {
    manifest,
    outline,
    pages,
    examples,
    scenarios,
    tables,
    references,
    install: installCommand(manifest),
    fullUrl: `${manifest.place}llms-full.txt`,
    /* A neighbour's demo stands beside this one on the site, in the directory
       named after its package. */
    neighbour: (packageName, pageId) => `${manifest.place.replace(/[^/]+\/$/, "")}${packageName.split("/")[1]}${addressOfPlace(`/${pageId}`)}`,
  };
  const index = pageIndex(run);

  /* The full text. */
  const parts = fullHead(run);
  const cuts: Cut[] = [];
  /* The props tables each page shows, for the search (`propEntries`). */
  const propsOfPages: PropsOfPage[] = [];
  /* Where the API index's body goes: it is written once every other page is,
     since it says which of them use each export (ADR-0044). */
  let indexAt: Spliced | undefined;
  for (const rubric of outline) {
    parts.push("", `## ${rubric.name}`, "", rubric.sentence);
    for (const page of rubric.pages) {
      const cut = pageSection(run, parts, page, propsOfPages);
      if (page.body === "api-index") indexAt = cut.spliced![0];
      cuts.push(cut);
    }
  }

  /* The scenarios follow the pages: what a consumer reads first is the install, the provider and the components. */
  if (scenarios.length > 0) cuts.push(scenariosSection(run, parts));

  const apiIndex = indexAt === undefined ? undefined : apiIndexOf(run, packageDir, link, parts, cuts, indexAt);

  const { sitePages, twins } = sitePagesOf(run, parts, cuts);

  /* An old address forwards to the page it is now; `addresses` throws on a
     moved id that collides or points nowhere. A moved example needs none: its
     anchor never reaches the server, its old page still stands, and the app
     forwards it there. */
  const forwarders = Object.entries(addresses(outline, moved).MOVED).filter(([old]) => !old.includes("/")).map(([old, current]): Forwarder => {
    const to = sitePages.find((page) => page.path === addressOfPlace(`/${current}`).slice(1))!;
    return { url: urlOf(manifest.place, `/${old}`), to: to.url, title: to.title };
  });

  /* The package's directory on the site is the second half of its name, as
     in `hrefOfNeighbour`. */
  const packageId = manifest.name.split("/")[1]!;
  const search = [
    ...searchEntries(packageId, outline, scenarios, examples),
    ...propEntries(packageId, propsOfPages),
    ...referenceEntries(packageId, outline, references),
    ...(apiIndex === undefined ? [] : exportEntries(packageId, apiIndex)),
  ];

  const full = `${parts.join("\n")}\n`;
  return { index, full, packaged: packagedText(run, full), pages: sitePages, forwarders, twins, search, ...(apiIndex === undefined ? {} : { apiIndex }) };
}

/** Writes `demo/.generated/llms.txt`, `demo/.generated/pages.json` and
    `forwarders.json` (the site's pages and the forwarders at old addresses,
    which `scripts/build-site.mjs` writes out), `search.json` (the
    package's search fragment, which the palette loads), every page's Markdown twin
    under `demo/.generated/twins/` (the demo's public files, so that the dev
    server serves them and the build carries them beside the pages),
    `docs/llms-full.md`, and `demo/.generated/references.json` where there are
    reference tables, which the app mounts. None is checked in: a generation
    drifts from its source (`.gitignore`). Hands the site's pages back for a
    demo's guard over them. */
export function generateLlms(given: LlmsJob): SitePage[] {
  /* The reference tables' ADR numbers as links, for the text, the pages and
     the `references.json` the app mounts alike. */
  const job = given.references === undefined ? given : { ...given, references: linkReferences(given.references, adrLinks()) };
  const { index, packaged, pages, forwarders, twins, search, apiIndex } = renderLlms(job);
  const indexPath = join(job.packageDir, "demo", ".generated", "llms.txt");
  const fullPath = join(job.packageDir, "docs", "llms-full.md");
  mkdirSync(dirname(indexPath), { recursive: true });
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(indexPath, index, "utf8");
  writeFileSync(join(dirname(indexPath), "pages.json"), JSON.stringify(pages), "utf8");
  writeFileSync(join(dirname(indexPath), "forwarders.json"), JSON.stringify(forwarders), "utf8");
  writeFileSync(join(dirname(indexPath), "search.json"), JSON.stringify(search), "utf8");
  writeFileSync(fullPath, packaged, "utf8");
  /* Anew every time: a page that is gone must not leave its twin behind. */
  const twinsDir = join(dirname(indexPath), "twins");
  /* Retries: on Windows a virus scanner holds fresh files for a moment. */
  rmSync(twinsDir, { recursive: true, force: true, maxRetries: 5 });
  mkdirSync(twinsDir);
  for (const twin of twins) writeFileSync(join(twinsDir, twin.path), twin.text, "utf8");
  if (job.references !== undefined) writeFileSync(join(dirname(indexPath), "references.json"), `${JSON.stringify(job.references, null, 2)}\n`, "utf8");
  /* The site's guard reads it too: no index, no file left behind. */
  const indexFile = join(dirname(indexPath), "api-index.json");
  if (apiIndex !== undefined) writeFileSync(indexFile, `${JSON.stringify(apiIndex)}\n`, "utf8");
  else rmSync(indexFile, { force: true });
  /* `API.md`, checked in: written here; with `--check` (`pnpm check:site`) a stale one fails instead. */
  const apiFile = join(job.packageDir, "API.md");
  const apiText = apiMd({ packageName: JSON.parse(readFileSync(join(job.packageDir, "package.json"), "utf8")).name, exports: exportedDeclarations(job.packageDir), entries: job.tables });
  if (!process.argv.includes("--check")) writeFileSync(apiFile, apiText, "utf8");
  else if (!existsSync(apiFile) || readFileSync(apiFile, "utf8") !== apiText) {
    throw new Error(`\`${apiFile}\` is out of date. Rewrite it with \`pnpm --filter ${JSON.parse(readFileSync(join(job.packageDir, "package.json"), "utf8")).name} props\` and commit it.`);
  }
  process.stdout.write(`API.md: ${Math.round(Buffer.byteLength(apiText) / 1024)} kB.\n`);
  process.stdout.write(`llms-full.md: ${Math.round(Buffer.byteLength(packaged) / 1024)} kB.\n`);
  return pages;
}
