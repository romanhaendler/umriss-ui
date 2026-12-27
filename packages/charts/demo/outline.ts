/* The outline of the demo of @umriss-ui/charts - in one place.

   It is data, not markup: sidebar, overview, jump palette, page head, props
   tables and the screenshot suite all read from it. The shape comes from the
   shell (`@umriss-ui/demo`), which all demos share (ADR-0020).

   One page per thing a reader looks up by name - the same rule core and table
   follow. "Axes and area" is not something anybody imports; `XAxis`, `Line`
   and `ControlChart` are. A rubric sorts the sidebar and stands in no address
   (CONTEXT.md, "Rubric"). Getting started comes first, after the scenarios
   page that opens the demo.

   What is NOT here: the examples. They come from the files under
   `demo/examples/` and from nothing else. */

import { SITE, addresses, apiIndexRubric } from "@umriss-ui/demo/outline";
import type { Moved, Rubric } from "@umriss-ui/demo/outline";

export type { Rubric, Page } from "@umriss-ui/demo/outline";

export const OUTLINE: readonly Rubric[] = [
  {
    id: "getting-started",
    name: "Getting started",
    sentence: "What to know before the first chart.",
    pages: [
      {
        id: "installation",
        name: "Installation",
        sentence: "Install the package, draw a first chart and size it in its container; light and dark follow the page. Read this once before the component pages; everything after it assumes it.",
        about: [
          "The command installs the package alone: React 19 or newer is its only peer and stays the application's own, and the package depends on nothing else. The stylesheet comes with the JavaScript, so there is nothing to import - `@umriss-ui/charts/styles.css` is there for setups that link stylesheets by hand. Its colours, type and sizes are `--uc-` tokens that fall back onto core's; [core's Theming page](" + SITE + "core/theming/#charts-tokens) lists them all.",
          "A chart takes its container's width and follows it; give it a `height`, or without one it fills its frame and is never below 300 px. `useChart(rows)` hands out `Chart`, its axes and its series, typed at the row; each reads its value from a row through `value`, a field name or a function - a value that is `null`, `undefined` or not finite is a gap, never a zero. The rows are one object per row in an array (also a series' own `data`); anything else is read as no rows, so the chart says \"No data\" and warns once in development, and `Array.from` makes rows of an Arrow table or a typed array. `undefined` while the rows load draws empty without a word.",
          "An instant is a `Date`, milliseconds since 1970, or - where the x axis says `time` - the ISO string an API sends (ADR-0052). On a time axis the ticks stand on the viewer's local clock, so a day begins at local midnight, unless the chart's `timeZone` names another zone. The words are English; German comes from `@umriss-ui/charts/wording/de`.",
          "The charts take German per chart: `wording={GERMAN_CHARTS_WORDING}` from `@umriss-ui/charts/wording/de`, as [the keyboard and screen reader example](#/chart/keyboard-and-screen-reader) shows - or for the whole application from one `ChartsWordingProvider` at the root (`<ChartsWordingProvider wording={GERMAN_CHARTS_WORDING}>`), a chart inside a dashboard widget included; a chart's own `wording` prop still wins. Charts read no provider of core's, so an application with both packages sets both. This demo has no EN/DE switch in its header.",
        ],
        keysOf: ["chart"],
        types: [],
        exports: [],
        installs: true,
      },
    ],
  },
  {
    id: "chart",
    name: "Chart",
    sentence: "The container and its axes: what is drawn on, and what the drawing is measured against.",
    pages: [
      {
        id: "chart",
        name: "Chart",
        sentence: "Holds the rows and draws the series on shared axes, one chart for every kind a screen needs (a plot, a graph). Reach for it whenever values are read over time or across categories.",
        about: [
          "Series and axes are children, and their order in the JSX is the drawing order and the colour order. The marks are drawn on canvas; axes, legend and tooltip are elements a screen reader and a test can read (ADR-0001).",
          "With a `Tooltip` the plot is one tab stop: the keys walk its values and a screen reader hears them (ADR-0030). `syncId` shares the pointer between charts; zoom is shared through the view, on [Zoom and pan](#/zoom-and-pan).",
          "**Print.** The chart redraws at the width of the sheet, in the light colours whatever the page's mode; the tooltip, the \"show all\" button and the data table's key are left off, and a chart is not broken across two sheets. An open data table prints in the plot's place, every row of it; a legend at the side prints every name, the chart growing for it. Series are told apart by more than colour (dash, marks), which is what survives black and white.",
        ],
        alternatives: [
          { when: "A single number with a small trend beside it", use: "`Sparkline` or `Stat` from @umriss-ui/core" },
          { when: "Work on lanes with a start and an end", use: "`Schedule` from @umriss-ui/schedule" },
        ],
        keys: [
          { key: "Tab", action: "Moves into the plot; the active point starts at the newest value." },
          { key: "← →", action: "Walk the values of the series read first; in a matrix, move from cell to cell (↑ ↓ too)." },
          { key: "↑ ↓", action: "Choose which series is read first." },
          { key: "↓ ↑ and ← →", action: "Where the y axis says `value` (horizontal bars), exchanged: ↓ ↑ walk the rows, ← → choose the series." },
          { key: "Page Up Page Down", action: "Jump a page of values back or on." },
          { key: "Home End", action: "Go to the first or the last value." },
          { key: "+ −", action: "Zoom in and out, where the x axis is `zoomable`." },
          { key: "Shift+← Shift+→", action: "Pan, where the x axis is `zoomable`." },
          { key: "0", action: "Go back to the x axis' own domain, where it is `zoomable`." },
          { key: "Escape", action: "Clears the active point." },
        ],
        accessibility: [
          "The plot is an image named by `aria-label` and described by a summary: the series, the visible stretch and each series' lowest and highest value in it. With a `Tooltip` it becomes one tab stop, the role `application` read as \"chart\", and the summary adds the keys. Pass `aria-label` (or `aria-labelledby`): without it the plot has no name, and the development build warns.",
          "When a key comes to rest, a polite live region beside the plot reads the active position and every series' value there, as the tooltip shows it; a pointer announces nothing. A reader who wants every value at once opens the `DataTable` (on [Tooltip](#/tooltip)), a plain table of what the chart shows.",
          "Under forced colours the chart draws in the system colours and tells its series apart by their marks instead of by colour. With reduced motion the tooltip appears without fading in.",
        ],
        limits: [
          "No error state of its own: where the rows could not be loaded, show an `Alert` from @umriss-ui/core. Waiting for them is `loading`.",
          "No pie, donut, radar or candlestick, no smoothing or animation, no WebGL (ADR-0032); the one export is a PNG, by `toPng()`. The share of a whole is bars on a percent axis: the Pareto page, \"Shares, not counts\".",
        ],
        types: ["ChartProps"],
        exports: ["useChart"],
      },
      {
        id: "axis",
        name: "Axis",
        sentence: "What a value is measured against: extent, ticks and labels, categories, several axes per side, time on the local clock or in a named zone, and a working-time axis that leaves out the hours nobody works (a scale).",
        about: [
          "Every scale is linear. An axis reads what its rows hold: a number is a position, a string a category, which gets a place, a tick and its name (ADR-0052); a working calendar maps time before it is drawn and marks every seam it took out (ADR-0001).",
          "An x axis zooms where it is `zoomable`; `domain` is then where it starts. That has a page of its own, [Zoom and pan](#/zoom-and-pan).",
        ],
        keysOf: ["chart"],
        limits: ["No logarithmic and no band scale: compute the logarithm in `value`; a category is a place on the linear scale (ADR-0032, ADR-0052).", "Time is the reader's unless the chart's `timeZone` names a zone (ADR-0076)."],
        types: ["XAxisProps", "YAxisProps"],
        exports: ["useChart", "workingCalendar"],
      },
      {
        id: "zoom-and-pan",
        name: "Zoom and pan",
        sentence: "Look closer at a stretch of a long series and move along it (zoom, pan, a viewport), mark a stretch with a brush (`onRange`), follow the live edge of a stream, by wheel, pinch, drag or key, and keep several charts on the same stretch.",
        about: [
          "`zoomable` on an x axis turns the gestures and keys on; nothing else is needed. The span shown is part of the chart's view (ADR-0047): `useChart(rows, { initialView, onViewChange })` takes a start and reports what the reader does, whole, at most once per frame; `setView(view)`, `domains` and `setDomain(axisId, span | null)` stand on what the hook returns. A lone x axis is `\"x\"`.",
          "Once an axis is zoomed, the chart offers 'Show all' over a corner of its plot - a button of its own, a tab stop beside the plot's, that brings every zoomed axis back and goes. Its words are the wording's `showAll`.",
          "Charts stay in step by sending each other what the reader did: each chart's `onViewChange` calls the other's `setView`. `setView` is not reported, so two charts linked both ways do not answer each other, and a pan does not jump back. `syncId` shares only the pointer.",
          "A zoom stops at `zoomLimits`; without them at three readings and at the data's extent. A y axis with `domain=\"visible\"` follows the stretch shown.",
        ],
        keys: [
          { key: "Alt + drag", action: "Mark a range, where `onRange` is given and the x axis is `zoomable`; a plain drag pans." },
          { key: "Space", action: "Start a range at the active point; Space again ends it, Escape cancels. Needs a `Tooltip`." },
        ],
        keysOf: ["chart"],
        limits: ["No zoom along y, no rectangle zoom and no navigator: the x span is the one zoom there is."],
        types: ["XAxisProps", "ChartOptions"],
        exports: ["useChart"],
      },
      {
        id: "view",
        name: "View",
        sentence: "How a reader is looking at a chart - the span in view and the hidden series - kept by the chart, reported whole, and gone back to with `setView` to restore it (saved state, a bookmark, a reload).",
        about: [
          "A chart holds its own view (ADR-0047): `{ domains, hidden }` - the span each zoomable x axis shows, by axis `id`, and the hidden series, by `name`. Whatever is at its default is absent, so a chart nobody touched reports `{}`.",
          "`useChart(rows, { initialView, onViewChange })`: `onViewChange` hears every change the reader makes once, always the whole view; `initialView` is the start, read once - a different value on a later render is ignored; `setView(view)` goes to a whole view later and is not reported. An axis id or a series name that no longer occurs falls out. Where a view is kept - state, storage, an address - is the application's decision; the chart remembers none.",
        ],
        keysOf: ["chart"],
        limits: ["The active point and the open data table are not part of the view: they are where the reader is, not how the chart is looked at."],
        types: ["ChartOptions", "ChartView"],
        exports: ["useChart"],
      },
    ],
  },
  {
    id: "series",
    name: "Series",
    sentence: "The kinds a chart can draw. They share the axes and mix freely; the order in the JSX decides what lies over what.",
    pages: [
      {
        id: "line",
        name: "Line",
        sentence: "Joins the readings of a series into a course (a line chart, a trend). Reach for it for anything measured over time: latency, a balance, hours left.",
        about: ["A missing reading breaks the line; nothing is drawn across a gap. With `step` a value holds until the next one, for things logged only when they change.", "A `value` given as a function is compared by its source text, so one that reads something outside its row (`(d) => d.duration * factor`) keeps its old course when that changes, and the development build warns once. Carry the value in the rows, or give the series a `key` that changes with it."],
        alternatives: [
          { when: "A quantity read from its foot", use: "area" },
          { when: "Single samples with nothing measured between them", use: "scatter" },
        ],
        keysOf: ["chart"],
        limits: ["No smoothing: a curve between two readings would invent values nobody measured (ADR-0032)."],
        types: ["LineProps"],
        exports: ["useChart"],
      },
      {
        id: "area",
        name: "Area",
        sentence: "A filled course (an area chart): down to zero for a quantity, between two edges for a range, stacked for parts of a whole.",
        about: ["Without `baseline` the foot is 0 and stays in the y extent. A range's lower edge is the `baseline` of the same series, not a second series - where either edge is missing, the fill has a hole."],
        alternatives: [{ when: "A value without a natural zero", use: "line" }],
        keysOf: ["chart"],
        types: ["AreaProps"],
        exports: ["useChart"],
      },
      {
        id: "bar",
        name: "Bar",
        sentence: "Bars (a bar or column chart, upright or horizontal): one per category, grouped side by side, stacked, or as shares of a whole.",
        about: ["The x axis reads the category from the row - a cost centre, a weekday - and gives each a place, a tick and its name (ADR-0052); a number or an instant places a bar as well. A bar's foot is 0, so one series carries both signs; a `baseline` floats it from one value to another, as in a waterfall. `bin()` counts values into the rows of a histogram: each bin's `from`, `to`, middle `x` and `count`, a value on an edge in the bin that edge starts, the last bin closed, values that are not numbers skipped; a `domain` is taken as given and what lies outside it is left out."],
        alternatives: [{ when: "Causes ranked by how much they contribute", use: "pareto" }],
        keysOf: ["chart"],
        limits: ["Under a `YAxis` with a `value` the bars grow along x; only `Bar` is drawn there, and the chart neither zooms nor marks a range."],
        types: ["BarProps"],
        exports: ["useChart", "bin"],
      },
      {
        id: "scatter",
        name: "Scatter",
        sentence: "Single readings as points, joined by nothing (a scatter plot, dots). Reach for it for samples, checks and events - anything that is not a course.",
        keysOf: ["chart"],
        types: ["ScatterProps"],
        exports: ["useChart"],
      },
      {
        id: "boxplot",
        name: "BoxPlot",
        sentence: "A distribution per position (a box plot, box-and-whisker): quartiles, median and whiskers, per service, per group or per hour. Reach for it to compare spreads, not single values.",
        about: [
          "Every number is the caller's: `median`, the two quartiles and where each whisker ends. The library computes none of them and names no quartile method or whisker rule, so a box aggregated in a database draws as well as one computed in the browser.",
          "A box stands on the x axis as a bar does: a group is a category the axis reads from the row, and a time axis carries a box per hour (ADR-0052). A missing median is a gap - no box is drawn there.",
        ],
        keysOf: ["chart"],
        limits: ["No horizontal boxes, no violin or jittered points, no box width by count: a density is smoothing, a jitter a picture that does not repeat."],
        types: ["BoxPlotProps"],
        exports: ["useChart"],
      },
      {
        id: "stateband",
        name: "StateBand",
        sentence: "What something was doing over time, as a band of coloured segments (a status timeline, a state chart). Reach for it for a vehicle, a service or a device.",
        about: [
          "`state` gives a state's place in `states`, which fixes the order, the name and the colour in one place (ADR-0007). Each segment runs to the next reading; a `null` leaves a hole, never a colour for unknown.",
          "Several bands share one axis as lanes: each names its `lane`, and the y axis lists one per name, the first at the top (ADR-0052). On a numeric y axis `laneFrom` and `laneTo` give a lane its edges instead.",
        ],
        alternatives: [{ when: "Work with its own start and end, and gaps between", use: "`Schedule` from @umriss-ui/schedule" }],
        keysOf: ["chart"],
        types: ["StateBandProps"],
        exports: ["useChart"],
      },
      {
        id: "matrix",
        name: "Matrix",
        sentence: "One value per cell across two axes (a heatmap), coloured by its limits or along a gradient. Reach for it to see whether a bad hour hits everyone or one row.",
        about: ["`row` places a cell's row, as it places every series along y - a string names the row, and the y axis lists one per name, the first at the top (ADR-0052); `level` decides its colour. A cell without a level stays a hole, not a zero. The tooltip carries the level as text, since colour alone carries no number."],
        keysOf: ["chart"],
        types: ["MatrixProps"],
        exports: ["useChart", "DEFAULT_GRADIENT"],
      },
    ],
  },
  {
    id: "limits-and-alarms",
    name: "Limits and alarms",
    sentence: "A value read against its limits, and a process against its own behaviour.",
    pages: [
      {
        id: "limitline",
        name: "LimitLine",
        sentence: "The limits a course is read against (a threshold, a reference line, an annotation): a line above the series, a band beneath them. Reach for it for objectives, budgets and alert levels.",
        about: ["A limit's tone follows its `severity`, never a colour of its own. The model is the one `@umriss-ui/core` uses for its verdicts, so a chart and a tile agree (ADR-0006)."],
        alternatives: [{ when: "Limits computed from the process itself", use: "controlchart" }],
        keysOf: ["chart"],
        types: ["LimitLineProps", "LimitBandProps"],
        exports: ["LimitLine", "LimitBand"],
      },
      {
        id: "controlchart",
        name: "ControlChart",
        sentence: "Centre line, control limits and the rule violations of a process (an SPC or Shewhart chart). Reach for it to see a process drift before it leaves its specification.",
        about: [
          "Control limits are computed from a named reference window, never from what happens to be visible; specification limits are chosen and drawn with `LimitLine` (ADR-0008).",
          "The rules - outlier, run, trend, two of three - are exported as plain functions, so the violations can stand beside the chart as text.",
        ],
        alternatives: [{ when: "Limits you set yourself", use: "limitline" }],
        keysOf: ["chart"],
        types: ["ControlChartProps"],
        exports: ["ControlChart", "controlLimits", "violations"],
      },
      {
        id: "pareto",
        name: "Pareto",
        sentence: "Causes sorted by weight with a cumulative line (a Pareto chart). Reach for it after a bad week, to see which few causes make most of the trouble.",
        about: ["`pareto()` sorts, adds up and folds the tail into one entry that stands last whatever its size; the bars, the line and the second axis are yours to compose."],
        keysOf: ["chart"],
        types: [],
        exports: ["pareto"],
      },
    ],
  },
  {
    id: "around",
    name: "Around the chart",
    sentence: "What stands beside the series: what a hover says, what the colours mean, and what the whole thing costs.",
    pages: [
      {
        id: "tooltip",
        name: "Tooltip",
        sentence: "What a hover reports (a hover card), and the values as a table for a reader who wants them all at once.",
        about: ["The crosshair snaps to a reading, never between two. The data table's key stands at the end of the legend.",
          "`useChart(rows, { onSelect })` hears a click or tap on a hit and Enter on the Active point, with the hit a custom `render` receives - once, never at the end of a drag, and for a double click only on its first click. The chart keeps and draws no selection; it needs a `Tooltip` for its hits and does not send the hit over `syncId`.",
        ],
        keysOf: ["chart"],
        types: ["TooltipProps", "ChartOptions"],
        exports: ["Tooltip", "DataTable"],
      },
      {
        id: "legend",
        name: "Legend",
        sentence: "What the colours mean (a key), and a switch for every series: a click hides it and shows it again, a double click shows only it (a solo).",
        about: [
          "The legend toggles by default: every entry of a named series is a button that says whether its series is shown. The hidden series are part of the chart's view, by `name` - no state of yours, and kept like the rest of the view, on [View](#/view). A series without a name cannot be hidden; its entry only explains.",
          "A double click, Alt/⌥+click or Shift+Enter on an entry shows only its series; on the only one visible, all again. A click acts at once rather than wait for a second, so a double click first toggles the series and back - its result is the same either way.",
          "A hidden series leaves the drawing, the y extent and the keys' walk; its entry stays, struck through, and keeps its colour, so showing it again moves nothing else. Nothing hides every series: what would shows all instead. A state band's entries are its states, and any of them hides or shows only the whole band.",
          "On the hook, `hidden`, `toggleSeries(name)`, `showOnly(name)` and `showAllSeries()` do the same from your own controls.",
        ],
        keys: [
          { key: "Enter Space", action: "Hide the entry's series, or show it again." },
          { key: "Shift+Enter", action: "Show only the entry's series; on the only one visible, all again." },
        ],
        accessibility: [
          "Every entry of a named series is a button whose `aria-pressed` says whether its series is shown, and the plot's summary names Shift+Enter. Where a click, a gesture or a setter would leave nothing visible and shows all instead, the chart's polite live region says so.",
        ],
        keysOf: ["chart"],
        types: ["LegendProps"],
        exports: ["Legend", "useChart"],
      },
      {
        id: "benchmark",
        name: "Benchmark",
        sentence: "Millions of points, measured in this browser rather than claimed: the time to prepare and draw them, and the frame rate while the pointer moves.",
        about: ["A hover redraws only the overlay layer, so the frame rate stays up over a million points. The figures in `packages/charts/docs/capabilities.md` come from here."],
        keysOf: ["chart"],
        types: [],
        exports: ["useChart"],
      },
    ],
  },
  apiIndexRubric("@umriss-ui/charts", {
    DEFAULT_CHARTS_WORDING: `the table [Charts wording](${SITE}core/language/#charts-wording) on core's Language page`,
    GERMAN_CHARTS_WORDING: `the table [Charts wording](${SITE}core/language/#charts-wording) on core's Language page`,
  }),
];

/* Old page ids and the page each lands on now - an old link still lands. The id
   "installation" is not the title "Getting started", which the other demos share. */
export const MOVED: Moved = {
  "getting-started": "installation",
  /* Examples that now sit on the pages of the chart's view: an old anchor still lands on its example. */
  "axis/zoom-and-pan": "zoom-and-pan/gestures-and-keys",
  "axis/visible-domain": "zoom-and-pan/visible-domain",
  "chart/cursor-sync": "zoom-and-pan/cursor-sync",
  "tooltip/toggling-legend": "legend/hide-a-series",
  "tooltip/legend-placement": "legend/above-or-below",
};

/* The addresses follow from the outline; their format is known to the shell
   (`@umriss-ui/demo`, `outline.ts`) and to nobody else. */
export const ADDRESSES = addresses(OUTLINE, MOVED);
export const { ALL_PAGES, placeOf, addressOf, fromPlace } = ADDRESSES;
