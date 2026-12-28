# @umriss-ui/charts

React canvas charts for data-dense dashboards: few chart kinds, each one drawn
properly. Lines, areas, bars, box plots, scatters, state bands and matrices compose into
one chart on shared axes — together with the instruments a monitoring screen is
made of: limit lines and bands, a control chart, a Pareto and a working-time
axis.

The package depends on **nothing but React**, and it will keep doing so (R-1.2).
It brings no component library, no date library and no chart framework, and the
lint rule over `packages/charts/src/**` holds that fast.

## Install

```bash
pnpm add @umriss-ui/charts
```

React 19 or newer as a peer, and nothing else. TypeScript 5.4 or newer (the declarations use `NoInfer`). `@umriss-ui/core` is **not** a
dependency and not a peer dependency — if an application uses both packages, it
does so because it chose to, not because this one required it (ADR-0020).

The package ships ES2022 syntax; an application that serves older browsers
transpiles it itself.

Every entry, `./wording/de` included, begins with `"use client"`, the directive a framework
with Server Components reads to treat a module as client code. A chart is declared by its hook,
`useChart`, so the declaration lives in a Client Component file: a Server Component renders that
file and hands it the rows. On a server a chart gives its labelled frame and an empty canvas; the
drawing arrives after mount. No test runs inside such a framework: the charts are rendered to a
string in a test.

## The smallest chart that runs

```tsx
import { Tooltip, useChart } from "@umriss-ui/charts";

interface Point {
  t: number;
  a: number;
}

const DATA: Point[] = [
  { t: 0, a: 12 },
  { t: 1, a: 18 },
  { t: 2, a: 15 },
  { t: 3, a: 24 },
];

export function Course() {
  const { Chart, XAxis, YAxis, Line } = useChart(DATA);
  return (
    <Chart height={280} aria-label="Course of one series">
      <XAxis value="t" label="Index" />
      <YAxis />
      <Line value="a" name="Series A" />
      <Tooltip />
    </Chart>
  );
}
```

`useChart(rows)` binds the chart to its rows, as `useTable` binds a table: it
hands back `Chart`, the axes and every series kind, typed at the row, so that
`value` is a field name the compiler checks - or a function where a field does
not suffice. A series with its own `data` is typed by that data instead, and
an x axis that reads such rows names their type: `<XAxis<Row> value="t" />`.
A y axis reads no value unless it is the axis the rows stand on (horizontal bars): otherwise its series place the rows along y. `Tooltip`, `Legend`, `DataTable`, `LimitLine` and `LimitBand` read no row and
are imported as they are (ADR-0048).

**In a generic wrapper** the row type is a parameter, and TypeScript cannot tell which of its keys hold numbers.
Name the fields as the table's wrappers do, `Extract<keyof Z, string>`, and pass them on with `as never`,
which leaves the check of the field to the caller of the wrapper:

```tsx
import { useChart } from "@umriss-ui/charts";

function Course<Z extends object>({ rows, field }: { rows: Z[]; field: Extract<keyof Z, string> }) {
  const { Chart, XAxis, YAxis, Line } = useChart(rows);
  return (
    <Chart aria-label={field}>
      <XAxis value={field as never} />
      <YAxis />
      <Line value={field as never} name={field} />
    </Chart>
  );
}
```

A name that no row has is a gap in every row; in development the chart says so once, naming the field.

The chart is a composite (ADR-0068): `ref`, `className`, `style`, `id` and `data-*` reach its root `<div>`; `aria-label` and `aria-labelledby` name the plot, and your `aria-describedby` is added after the plot's own summary.

A series is an element, not an entry in a configuration object: the order in the
JSX decides what lies over what, and at the same time the palette colour.

On a touch screen a tap shows the tooltip, and a tap on empty plot or outside
the chart takes it away; a finger swiping over the chart scrolls the page.

**By keyboard and screen reader**, a chart with a `<Tooltip>` is one tab stop:
the arrows walk its values, ↑/↓ choose the series read first (on horizontal
bars ↓/↑ walk the rows and ←/→ choose the series), and a screen
reader hears each value once the keys rest and a summary of the whole. A chart
with a zoomable x axis is one as well, without a tooltip: there is nothing to
walk, and plus, minus, Shift with an arrow and 0 zoom and pan it. `onSelect` on
`useChart` hears a click on a hit and Enter on the walked one; the chart keeps
no selection. `onRange` on `useChart` hears a stretch the reader marks - Alt with
a drag where the chart zooms, a plain drag where it does not, or Space on the
keyboard (start, then end) - once, on release; the chart keeps no range either. The words, and with them the numbers and the dates and times of the
axes, tooltip, data table and screen-reader text, are English (`en-GB`, 24-hour
clock); German (`de-DE`) comes from its own subpath. The `locale` of the
wording is the one input - the browser's language is not read:

```tsx
import { GERMAN_CHARTS_WORDING } from "@umriss-ui/charts/wording/de";

<Chart aria-label="Verlauf" wording={GERMAN_CHARTS_WORDING}>…</Chart>
```

To set it once, wrap the app (or a page) in `ChartsWordingProvider`; every chart below it, also one inside a
dashboard widget, speaks that wording. A chart's own `wording` is merged over the provider's, so one chart can
still differ. An app that uses `@umriss-ui/core` as well sets both providers - the charts depend on nothing:

```tsx
import { ChartsWordingProvider } from "@umriss-ui/charts";

<ChartsWordingProvider wording={GERMAN_CHARTS_WORDING}>
  <App />
</ChartsWordingProvider>
```

## Styles

Nothing to import. `dist/charts.js` loads its own stylesheet; the axes, ticks,
legend and tooltip are DOM and take their values from it, and only the series
are drawn on canvas. The stylesheet touches nothing but the chart's own `uc-`
elements and lies in the layer `umriss.components`, so an application's CSS
wins. `@umriss-ui/charts/styles.css` stays exported for setups that link
stylesheets by hand.

**Colours** come from `--uc-*` variables that fall back to the tokens of
`@umriss-ui/core` where they exist and to literals where they do not. The palette is `--u-chart-1` to
`--u-chart-6`; core's README holds a brand file that sets them, light and dark. Where colour alone
does not tell the series apart (printouts, colour-blind readers), `encoding="marks"` on `Chart` gives
each series a dash and a marker shape, and a hatch on bars, states, cells and limit bands, by the same
palette place; the default stays `encoding="color"`, and `encoding="marks"` is the route for those readers. **Light and
dark** follow the application's `color-scheme`: the canvas colours are resolved
anew when the attributes of the root element or of an ancestor of a chart (a `.dark` class, a
`color-scheme` on a container) or the system preference change; `invalidateTheme()` covers any other switch.
The text sizes (`--uc-size-tick`, `-title`, `-legend`, `-tooltip`) are in `rem` and grow with the root size. **Fonts** are not
loaded: Geist when the application has it, the system fonts otherwise.
**Browsers:** Chrome 125, Firefox 121, Safari 17.5 or newer.

## What it can do

* **Seven series kinds** in one chart on shared axes: `Line`, `Area`, `Bar`,
  `BoxPlot`, `Scatter`, `StateBand`, `Matrix`. Occupancy — work on people or vehicles, idle time,
  double bookings — is `@umriss-ui/schedule`'s (ADR-0026).
* **Rows as they come** (ADR-0052): an axis reads a category from a string -
  a place, a tick and its name each, in the rows' order or your own
  `categories` - and an instant from a `Date` or, with `time`, from the ISO
  string an API sends. No position computed per row, no tick list, no lookup.
* **Several axes per orientation**, each with its own extent; only the first
  registered axis per orientation draws a grid.
* **The chart holds its own view** (ADR-0047): an `XAxis zoomable` zooms and
  pans by wheel, pinch, drag and keys within its `zoomLimits`, and a 'Show
  all' button brings the whole back; the legend hides and shows a series on a
  click and shows only it on a double click. `useChart(rows, { initialView,
  onViewChange })` takes a start, read once, and reports what the reader does,
  always the whole view - charts in step send each other theirs through
  `setView`, which is not reported; `setDomain`, `toggleSeries`, `showOnly`
  and `showAllSeries` stand on what the hook hands back.
* **A chart that is loading says so**, as the table does: `loading` keeps
  and dims a course already drawn, and where there is nothing yet a
  silhouette of the chart to come shimmers in the plot (ADR-0042).
* **A chart follows the printed page**: when the page goes to print, the chart
  measures its plot as the print layout gives it and draws there, its axes
  included, and returns to its screen width afterwards. Proved in Chromium
  (`page.pdf()`), in the light colours; the tooltip and the buttons do not print, an open data table prints every row in the plot's place, and page breaks between charts stay with your print
  stylesheet.
* **The instruments**: `LimitLine` and `LimitBand`, `ControlChart` with its four
  rule violations, `pareto()` with a collected remainder, `bin()` for a
  histogram, and a working-time axis that takes the empty hours out and marks
  every removed span. `<Tooltip limits />` reads the labelled limits at a hit.
* **The pure modules are exported**, not hidden: `assess`, `controlLimits`,
  `zones`, `violations`, `pareto`, `workingCalendar` and the rest. Whoever
  wants to draw something other than the composition offers should reach the
  arithmetic without rebuilding it.
* **Performance, measured rather than claimed**, up to three series of a
  million points, with the hover at 60 FPS throughout. The figures, the
  measuring run and its conditions stand once, in
  [`docs/capabilities.md`](https://github.com/romanhaendler/umriss-ui/blob/main/packages/charts/docs/capabilities.md) under "Performance" — they are
  not repeated here, so that a new measurement has one place to go.

### The picture

`toPng()` on what `useChart` returns resolves to a PNG `Blob` of the chart as
the reader sees it: plot, axes and legend on the chart's own ground, in the
colour scheme in use, at least twice its CSS pixels (ADR-0075). The tooltip,
the crosshair, the "Show all" button and the data table are not in it. It
rejects when the chart is not mounted or has no size. Where the picture goes
is yours:

```tsx
const { Chart, toPng } = useChart(rows);

// Download
const save = async () => {
  const url = URL.createObjectURL(await toPng());
  Object.assign(document.createElement("a"), { href: url, download: "trend.png" }).click();
  URL.revokeObjectURL(url);
};

// Clipboard
const copy = async () =>
  navigator.clipboard.write([new ClipboardItem({ "image/png": toPng() })]);
```

What it deliberately cannot do — animations, a log scale, pie, donut and
radar — stands, with the reason, for all seven packages in
[ADR-0032](https://github.com/romanhaendler/umriss-ui/blob/main/docs/adr/0032-what-umriss-is-not.md). Stacking is not among
them: bars and areas stack (`stack`, `normalize`). Neither are horizontal
bars: give the `YAxis` the `value` in place of the `XAxis`, and the names stand
on the left, the first at the top, with the bars growing along x (ADR-0085).

## Live data

A live chart takes `domain="data"` on its time axis: the axis ends at the newest reading. The default,
`"nice"`, widens both ends to whole steps of the clock, which on a short window can leave about a third of
the plot empty.

```tsx
<XAxis value="t" time domain="data" />
```

For a fixed window that stays put while it fills, pass the two instants:
`domain={[now - 3_600_000, now]}`. With a `zoomable` axis, move the view with `setView` instead, as the
demo's [Zoom and pan](https://github.com/romanhaendler/umriss-ui/blob/main/packages/charts/demo/examples/Zoom-and-pan/06-follow-the-live-edge.tsx)
shows.

## Time zone

`<Chart timeZone="Europe/Berlin">` draws every time axis of the chart, a
working-time axis included, in that IANA zone for a reader anywhere; without
it the reader's zone holds, as before. An unknown name throws Intl's
`RangeError`. The chart needs no other package for it, so a charts-only app can
show a trend in UTC with `timeZone="UTC"`.

* **The texts** - tick labels, tooltip, readout, data table and summary - are
  written with Intl's `timeZone` in the wording's `locale`.
* **The label**: where the reader's zone, canonicalised through Intl, is
  another, the zone's generic name stands after the time axis's own title (or
  alone, where it has none), once the page has mounted. The picture paints it
  with the title.
* **The tick rule**, for a named zone and the reader's alike: steps of a day or
  longer stand on the zone's midnights, months and years; steps below a day on
  the zone's whole multiples in real time, so a two-hour grid stays on even
  hours after a clock change. The hour a change removes has no tick; the hour
  it doubles is ticked twice, and each label, the tooltip and the readout carry
  the offset (`01:00 GMT-4`, `01:00 GMT-5`).
* `localOffset(instant, timeZone?)` and `workingTimeTicks(…, offset, timeZone?)`
  take the zone as an optional last argument.

An application on `@umriss-ui/core` names the zone once in its formats and
passes `useFormats().timeZone` to the chart; see core's README on formats.

## More

* The demo, in a checkout: `pnpm dev:charts` (port 4174). It is the documentation — every page
  shows running examples with their source and the props table generated from
  `src/`, each prop linked to the examples that show it. Every export is listed in
  [API.md](https://github.com/romanhaendler/umriss-ui/blob/main/packages/charts/API.md), and one search finds across all seven packages.
* [`CHANGELOG.md`](CHANGELOG.md) — what changes for a caller.
* **For a coding agent**: `docs/llms-full.md` inside the installed package —
  the demo as one Markdown file, pinned to the installed version: every page
  with its examples' source, its props tables and why it is built as it is,
  and an index of every export with its comment and its declaration. The running documentation of a version is opened as [the repository README describes](https://github.com/romanhaendler/umriss-ui#see-it-running): check out the tag `<package>-v<version>`, then `pnpm start`.
* [`docs/capabilities.md`](https://github.com/romanhaendler/umriss-ui/blob/main/packages/charts/docs/capabilities.md) — every capability with the
  level at which it is proved.
* [`../../docs/design-language.md`](https://github.com/romanhaendler/umriss-ui/blob/main/docs/design-language.md) — the design
  language all seven packages share.

## Testing

Tested: Vitest 5 and Jest 30 (with babel-jest), both on jsdom. happy-dom and Jest 29 may work and are
not promised. `check:dist` runs a test of the installed package in a Vitest project and a Jest project
that hold exactly the files below. A chart-only application installs no core, so the lines are given in
full here.

**Vitest** needs one line, `server.deps.inline`: Vitest hands a dependency to Node, and Node cannot
import the stylesheet that the package's JavaScript imports (`Unknown file extension ".css"`). Inlined,
Vitest's own pipeline handles it.

```ts vitest.config.ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./umriss.setup.js"],
    server: { deps: { inline: [/@umriss-ui/] } },
  },
});
```

**Jest** needs two settings: `moduleNameMapper` maps every stylesheet to an empty module, and
`transformIgnorePatterns` lets babel-jest compile the package, which ships ES modules. Babel's config
must apply to `node_modules`, so it is a root `babel.config.*`, not a `.babelrc`.

```js jest.config.cjs
module.exports = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/umriss.setup.js"],
  moduleNameMapper: { "\\.css$": "<rootDir>/css-stub.cjs" },
  transformIgnorePatterns: ["/node_modules/(?!(@umriss-ui)/)"],
};
```

```js css-stub.cjs
module.exports = {};
```

```js babel.config.cjs
module.exports = {
  presets: [
    ["@babel/preset-env", { targets: { node: "current" } }],
    ["@babel/preset-react", { runtime: "automatic" }],
  ],
};
```

**Next.js** with `next/jest`: put the umriss packages in `transpilePackages`; the preset stubs the
stylesheets and compiles the packages itself.

**The setup file** gives jsdom what a chart needs to lay out. jsdom measures nothing, so the
`ResizeObserver` reports a fixed size (600 x 280) for whatever it observes; without a size the chart
stays empty, and neither the legend nor "Show data" appears. jsdom has no canvas, so `getContext`
returns `null`, which a chart copes with. The file is the same for both runners:

```js umriss.setup.js
globalThis.ResizeObserver = class {
  constructor(callback) {
    this.callback = callback;
  }
  observe(target) {
    const box = { inlineSize: 600, blockSize: 280 };
    this.callback([{ target, contentRect: { width: 600, height: 280 }, contentBoxSize: [box] }], this);
  }
  unobserve() {}
  disconnect() {}
};

HTMLCanvasElement.prototype.getContext = () => null;
```

## Licence

MIT — see [`LICENSE`](LICENSE).
