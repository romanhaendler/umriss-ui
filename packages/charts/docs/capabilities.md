# STATUS – @umriss-ui/charts V0

Every capability per component, with the level at which it is proved (R-7.5).

Levels of proof:

* **Unit** – vitest, `packages/charts/tests-unit/`
* **Interaction** – Playwright, `tests-visual/features-interaction.spec.ts`
* **Screenshot** – Playwright, `tests-visual/screenshots.spec.ts` (pages 1–6 × light/dark)
* **Manual** – checked in the demo, not automated

State: packages C.1–C.7 complete; `mixed-series-kinds` 01–05, the three
operations packages (`judging-values`, `shopfloor-instruments`,
`plant-at-a-glance`, the charts share) and `library-audit` 03/05 delivered.
Screenshot pages carry their name in brackets.

## `Chart` (container, from `useChart`)

| Capability | Rule | Proved at |
|---|---|---|
| Two canvas layers, the HTML layer above them | R-2.8 | Unit (jsdom), Screenshot |
| DPR scaling and rebinding on a DPR change | R-2.9 | Manual |
| `width` as a number and as `"100%"`, `height` | 4.1 | Screenshot (page `sizes`) |
| ResizeObserver, coalesced onto rAF | R-2.10 | Interaction (collapse/expand) |
| Size 0: do not draw, do not throw | R-2.10 | Unit (layout), Unit (jsdom) |
| Dirty flags per layer, exactly one rAF | R-2.11 | Manual (benchmark FPS) |
| Hover draws the overlay layer only | R-2.11 | Manual (benchmark FPS: 60 at 3 million points) |
| `padding` as a number and as an object | 4.1 | Unit (layout), Screenshot (`configuration`) |
| `role="img"` + `aria-label` on the plot area, the legend beside it rather than inside it; canvas `aria-hidden` | R-7.6 | Unit (jsdom) |
| With a tooltip, or a zoomable x axis, the plot area is one tab stop: `role="application"`, `aria-roledescription`, its ring on `:focus-visible`; without a tooltip there is no walk, the summary names the zoom keys only and the live region reads the span in view after a zoom key | ADR-0030 | Unit (jsdom keyboard), Interaction, Screenshot (`focused-active-point`) |
| ←/→, Home/End, PageUp/PageDown walk the Active point over the visible positions, gaps skipped; ↑/↓ change the emphasised series (on horizontal bars the two exchange, ADR-0085); a matrix walks cell by cell; Escape clears, blur clears | charts-a11y Q2, R1-R7 | Unit (walk), Unit (jsdom keyboard), Interaction |
| One Active point for pointer and keyboard, the last input winning; a pointer's leave keeps the keyboard's; it travels over `syncId` | ADR-0030 | Unit (jsdom keyboard), Interaction |
| A polite readout after a key, never after the pointer, once the keys rest 150 ms; the emphasised series first | charts-a11y Q4, R11 | Unit (jsdom readout) |
| A summary the plot is described by: series, visible stretch, each series' range there, the keys | charts-a11y R10 | Unit (jsdom readout) |
| `+`/`−`, Shift+←/→ and `0` zoom, pan and go back to the axis' own `domain` - only where the x axis is `zoomable`; the Active point keeps its place across `setView` | charts-a11y Q6, ADR-0047 | Unit (jsdom zoom keys) |
| The charts' own wording, English by default, German from `@umriss-ui/charts/wording/de`; `empty` wins over it | ADR-0031 | Unit (jsdom wording) |
| `encoding="marks"`: each series a dash and a marker shape (line, area outline, scatter) or a hatch (bar, area fill) by its palette place - the first plain -, a caller's `dash` winning; a state hatched by its name, alike in every band that lists it, a matrix step by index, a limit band hatched in its colour; the legend's chips show the same, an area's its dash over its hatched fill; default off | charts-alternatives C3, 04 | Unit (marks, draw, jsdom encoding), Screenshot (`told-apart-without-colour`, `marks-on-every-kind`, `bands-limits-and-cells`) |
| DEV warning without `aria-label` | R-7.6 | Manual |
| Series kinds can be mixed in one chart | ADR-0002 | Screenshot (`mixed`), Interaction |
| Every series kind can be bound to every axis - under a `YAxis` with a `value` only `Bar` is drawn (ADR-0085) | R-4.12 | Unit (scene) |
| SSR: `renderToString` does not throw | R-7.4 | Unit (SSR) |
| `onPerf` instrumentation | R-5.1 | Manual (benchmark page) |
| `syncId`: the pointer's x position, in domain units, shared by every chart of the id - a crosshair in each, the tooltip only under the pointer, cleared when the pointer leaves; zoom is not shared by it | Q21 | Interaction (cursor sync) |
| `useChart(rows, { onSelect })`: a click or tap on a hit, and Enter on the Active point, report the hit the tooltip's `render` receives - once, not at the end of a drag, a double click on its first click only; the chart holds and draws no selection; DEV warning without a `<Tooltip>`; the summary names Enter only where it is given; the hit does not travel over `syncId` | ADR-0003, ADR-0023 | Unit (jsdom onSelect) |
| `useChart(rows, { onRange })`: Alt with a drag where an x axis zooms, a plain drag where none does, marks a stretch; `onRange({ axisId, from, to })` once on release, `from` not after `to` whichever way the drag went; the ends are the pointer's x at press and release, clamped to the plot and not snapped; a press of 4 px or less stays a click and reaches `onSelect`, a range never does; a plain drag on a zoomable chart still pans; Escape and a pointer cancel report nothing; with several x axes one report per axis, each with its `axisId`; the chart keeps no range | ADR-0074 | Unit (jsdom range) |
| The band while the pointer is down: the first series' colour, an outline in the system colour under forced colours, covering the stretch; gone on release; no tooltip while the drag runs | ADR-0074 | Unit (jsdom range: tooltip); Manual (demo, Zoom and pan) |
| Without `onRange` nothing changes: no gesture, no cursor, no summary sentence; Alt with a drag still pans | ADR-0074 | Unit (jsdom range) |
| A touch on a zoomable chart pans; where no x axis zooms and `onRange` is given the container takes `touch-action: pan-y`, so a horizontal finger makes a range and a vertical one scrolls the page | ADR-0074 | Unit (jsdom range: touch-action); Manual (touch) |
| A category axis: `from` and `to` are the first and the last category the drag touches, as the strings the rows hold, in the axis' order; one place twice for a drag inside one place | ADR-0052, ADR-0074 | Unit (jsdom range axes) |
| A time axis reports milliseconds; a calendar axis reports wall-clock instants through its mapping, so a range over a weekend holds the weekend's dates | ADR-0074 | Unit (jsdom range axes) |
| Keyboard: Space sets the start at the Active point, the walk moves it, Space sets the end and reports once; Space twice on one point gives `from === to`; an end before the start is swapped; Escape cancels the start and a second Escape clears the point; blur cancels; Shift+Space and Space with a modifier are left alone; a DEV warning once without a `<Tooltip>`, the pointer still working | ADR-0030, ADR-0074 | Unit (jsdom range keys) |
| A polite readout: the start ("Range from {x} started.") and the range ("Range from {a} to {b}.") in the axis' format, a cancel says nothing; the summary names Space only with `onRange` and a tooltip; German wording on `GERMAN_CHARTS_WORDING` | ADR-0074 | Unit (jsdom range keys) |
| `useChart(rows).toPng()`: a PNG Blob of the plot with its grid, series, limits and bands and of the axes with ticks, labels and titles, on the chart's own ground in the scheme in use, at the chart's CSS size times max(`devicePixelRatio`, 2) - not the tooltip, the crosshair, "Show all", the data key, the screen-reader texts; rejects when the chart is not mounted or has no size | ADR-0075 | Unit (jsdom picture), Interaction (picture), Screenshot (`picture`) |
| `empty`: "No data" or the caller's content, centred in the plot area when no visible series has a point; axes and frame stay | Q18 | Unit (jsdom empty state), Screenshot (`empty`) |

## Registration, data, materialisation

| Capability | Rule | Proved at |
|---|---|---|
| Children register configuration; they render no pixels | R-2.1 | Unit (scene) |
| Registration order = drawing order | R-2.1 | Unit (scene) |
| A palette place by name: in order on first mounting, and a returning series gets its colour back; without a name by position, with a DEV warning on a change | R-2.1 | Unit (scene) |
| A config change only sets dirty flags, no synchronous draw | R-2.2 | Unit (scene) |
| A child outside `Chart`: DEV error, silent in PROD | R-2.3 | Manual |
| `useChart(rows)` binds `Chart`, the axes and every series kind to the rows, typed at the row; `value` a field name of the row or a function; a series with its own `data` is typed by it | R-2.4, ADR-0048 | Type (`useChart.test-d`), Unit (useChart, materialisation), Screenshot |
| `null`/`undefined`/`NaN`/±Infinity = a gap, no joining across it, outside the extent | R-2.5 | Unit (materialisation), Interaction, Screenshot |
| DEV sortedness check once per data change, for every series with a binary-search hit (not the matrix), naming the series | R-2.6 | Unit (materialisation, scene) |
| Materialisation into `Float64Array`, once per change | R-2.7 | Unit (materialisation) |
| An axis' value range comes only from the series bound to it | R-4.13 | Unit (materialisation, scene) |
| One order across the series kinds (drawing, and the first palette assignment) | R-2.1 | Unit (scene) |
| Series configuration as a discriminated union over `kind` | — | Unit (scene), type check |
| A second channel for the baseline, only where a kind needs it | R-2.7 | Unit (materialisation) |
| The baseline enters the value range of its Y axis | R-4.13 | Unit (materialisation, scene) |
| A fixed domain wins against the widened value range | 4.2 | Unit (layout) |
| A change of baseline or series kind materialises afresh | R-2.2 | Unit (scene) |
| A hidden series (by `name`, through the view): not drawn, not hit, not in its axes' extent nor the keys' walk; a stack closes over it | Q17, ADR-0047 | Unit (scene, jsdom scene, jsdom stacking, jsdom legend toggle), Screenshot (`hide-a-series`) |
| Functions compared by source text, a native or bound one (`Intl.NumberFormat#format`) by identity; a `calendar` by its intervals | R-2.2 | Unit (jsdom scene, limits and bands in the scene) |

## `XAxis` / `YAxis`

| Capability | Rule | Proved at |
|---|---|---|
| The 1-2-5 tick algorithm | R-4.1 | Unit (ticks) |
| Default format through `Intl`, decimals from the step | R-4.1 | Unit (ticks), Screenshot |
| Tabular figures in every number | acceptance 5 | Screenshot |
| `domain="nice" \| "data" \| [min,max]` | 4.2 | Unit (ticks, layout), Screenshot (`configuration`) |
| `YAxis domain="visible"`: the extent of the points inside the fixed x domain, a fixed foot and the limits included; every point where the x domain is not fixed | Q19 | Unit (materialisation, scene), Screenshot (`visible-domain`) |
| A constant series → domain ±1 | R-4.3 | Unit (ticks) |
| The zero line stronger than the grid | R-4.2 | Manual |
| `tickCount`, `tickFormat` | 4.2 | Unit (layout), Screenshot |
| Any number of X and Y axes | R-4.12 | Screenshot (`axes`), Interaction |
| A duplicate id per orientation: DEV invariant | R-4.12 | Unit (scene) |
| A series' unknown axis reference: DEV invariant | R-4.12 | Unit (scene) |
| An axis with no series bound: DEV warning, domain [0,1] | R-4.13 | Unit (scene) |
| Grid default: only the first registered axis per orientation | R-4.15 | Screenshot (`axes`), Unit (scene, warning) |
| `alignTicks` on a further y axis: the first y axis' tick count, its own domain widened until its ticks stand on that grid, steps 1-2-5; margins of a first axis whose ticks do not fill its domain carried over | Q24 | Unit (ticks, layout), Screenshot (`aligned-ticks`) |
| `position` on all four sides | R-4.16 | Unit (layout), Screenshot (`axes`) |
| Right and top labels mirror their alignment | R-4.16 | Interaction |
| The Y title rotated outside, along the axis | R-4.16 | Unit (layout, band width), Screenshot |
| `time`: ticks on local boundaries from the minute to the month, across a clock change | Q15 | Unit (time axis, under Europe/Berlin) |
| `time`: labels by level in en-GB, 24 h (`15:00`, `17 Mar`, `Mar 2026`), the date on the first tick and on the first of a new day (the year on a day axis); `tickFormat` for any other language | Q15 | Unit (time axis), Screenshot (`time`) |
| `time` with `domain="nice"`: widened to whole local units of the step (the hour under six-hour ticks), a minute step to itself | Q15 | Unit (time axis) |
| `ticks` with `domain="nice"`: widened to the named ticks, not to a 1-2-5 grid | — | Unit (layout), Screenshot (`by-limits`, `burn-down`) |
| `time` with a `Bar` or `BoxPlot` series: the step is never shorter than the bars' step, shorter ones of the step table skipped and `tickCount` choosing among the rest; none for a line alone, a working-time axis or explicit `ticks` | — | Unit (bar time ticks), jsdom (bar time ticks) |
| `time` over less than a minute (an axis without data): no ticks | Q18 | Unit (time axis) |
| `zoomable`: Ctrl/⌘ + wheel and a pinch zoom around the pointer, a drag and a horizontal or Shift wheel pan, a double click goes back to the axis' own `domain`; without it nothing zooms and the plain wheel stays the page's | Q19, ADR-0047 | Unit (jsdom zoom keys), Interaction (zoom and pan) |
| The span shown is the chart's view (`domains`, by axis id, `"x"` for a lone axis): `useChart(rows, { initialView, onViewChange })`, `initialView` read once, changes the reader makes reported whole once per change and at most once per frame, never for the start; `setView(view)`, `domains` and `setDomain(axisId, span \| null)` on the hook; an id that names no zoomable x axis falls out | ADR-0047, component-view Q5, Q6, Q10, Q22 | Unit (view), Unit (jsdom zoom keys) |
| `setView(view)` goes to a whole view and is not reported through `onViewChange` - two charts linked both ways by `onViewChange: (v) => other.setView(v)` stay in step and do not answer each other; a view with the content already shown changes nothing | ADR-0047 | Unit (jsdom useChart, jsdom zoom keys) |
| Following the live edge (the last hour kept in view while readings arrive, stopped by the reader's zoom or pan, resumed by a button) is the application's: `setView` on each arrival, which is not reported, and `onViewChange` as the stop - the Zoom and pan page, "Follow the live edge, with pause" | ADR-0047 | Unit (jsdom follow the live edge) |
| `zoomLimits: { min, max }` keeps a zoom's span between the two; without them at most the data's extent and at least three data steps (the smallest distance between neighbouring points); no zoom reaches a span of no width | component-view Q12 | Unit (view), Unit (jsdom zoom keys, scene frame) |
| 'Show all': once a zoomable x axis shows a span of its own, a quiet button over the plot area's corner (top right; bottom right under a legend or data key above) brings every zoomed axis back, reported once, and goes - a tab stop beside the plot's application role, handing its focus to the plot as it goes; label `showAll` in the wording; tokens only, forced colours and reduced motion as the legend's entries | component-view Q13, 04 | Unit (jsdom show all), Interaction (show all), Screenshot (`show-all`) |
| Charts in step: each chart's `onViewChange` calls the others' `setView` | component-view Q14 | Unit (jsdom zoom keys), Interaction (cursor sync) |
| The hidden series are the view's `hidden`, by `name`; `hidden`, `toggleSeries(name)`, `showOnly(name)` and `showAllSeries()` on the hook; a name no series carries falls out, and comes back hidden with its series | ADR-0047, component-view Q10, Q22 | Unit (view, jsdom legend toggle) |
| The legend's gestures: a click toggles at once; a double click, Alt+click or Shift+Enter shows only that series (a state's entry: its bands), on the only one visible all; whatever would hide every series shows all, and the polite live region says so (`allShown`); the plot's summary names Shift+Enter (`legendHelp`) | component-view 03 | Unit (view, jsdom legend toggle), Interaction (legend's gestures) |
| A view kept outlives a reload and is restored by handing it back | ADR-0047, component-view Q20 | Interaction (`keep-and-restore`) |

## Categories and instants (ADR-0052)

What an axis reads from a row, beyond a number. A category axis is the numeric
axis with the map kept by the library: every promise above holds on it.

| Capability | Rule | Proved at |
|---|---|---|
| A string on the x axis is a category: every distinct one gets a place, a tick and its name, in the order of first occurrence - the series in registration order, a hidden one included | ADR-0052 | Unit (materialisation, jsdom categories), Screenshot (`per-category`) |
| The type of the first value that is a place decides the axis' kind, never its content: `"2024"` is a category, `2024` a number | ADR-0052 | Unit (materialisation, jsdom categories) |
| One kind per axis: a number or a `Date` among categories, a category or a `Date` among numbers, is not placed, and DEV names the series; along y, a series of numbers on an axis of categories | ADR-0052 | Unit (jsdom categories, categories on y, instants) |
| A matrix with categories along both axes brings its column once per row: nothing to say in DEV | ADR-0052 | Unit (jsdom categories on y) |
| A series moved to another axis takes its categories and its lane with it; `time` said later or taken back reads the axis anew | ADR-0052 | Unit (jsdom categories on y, instants) |
| Long category names wrap onto two lines and thin out as named ticks do | — | Unit (layout), Screenshot (`pareto`) |
| The rows of a category axis in any order; a hit and a `value` function's index are the caller's row; a row without a category is left out | ADR-0052 | Unit (materialisation, jsdom categories) |
| The same category twice in one series: drawn in the one place, named in DEV | ADR-0052 | Unit (jsdom categories) |
| Bars side by side and stacked, a line on the middle of a bar's place, a series' own `data` adding its categories | ADR-0002, ADR-0052 | Unit (jsdom categories), Screenshot (`grouped`, `stacked`, `pareto`, `detailed`) |
| `categories`: the order and the extent - an empty place kept, a category not listed not drawn and named in DEV, the axis and the empty state where there are no rows; it makes a category axis whatever the rows hold, an empty list too | ADR-0052 | Unit (jsdom categories), Screenshot (`categories`) |
| `categoryLabel`: what is written for a category, under the tick and in the tooltip, the readout, the summary and the data table; two categories of one label keep two places | ADR-0052 | Unit (jsdom categories), Screenshot (`categories`, `above-or-below`) |
| `tickFormat`, `ticks` and `tickCount` on a category axis: not applied, named in DEV | ADR-0052 | Unit (jsdom categories) |
| A category axis spans its places with half a step at either end, whatever stands on it; `zoomable` and the view's span count in places; a fixed `domain` pair is places | ADR-0052 | Unit (jsdom categories), Screenshot (`above-or-below`, `limits-and-state`) |
| Along y: a `Matrix` whose `value` reads a string names its rows, and its tooltip the cell's row; a `StateBand` names its `lane`, 0.8 of its category's step; `categories` and `categoryLabel` on `YAxis`; the first category at the top | ADR-0052 | Unit (jsdom categories on y), type check, Screenshot (`by-limits`, `one-lane-each`, `limits-and-state`) |
| A `Date` in the rows puts its x axis in time without `time` | ADR-0052 | Unit (materialisation, jsdom instants), Screenshot (`time`) |
| With `time`, a string is an ISO 8601 instant by the platform's rule (a date with a time and no offset local, a date alone UTC); one that is none is not drawn, and DEV names its series and row | ADR-0052 | Unit (materialisation, jsdom instants), Screenshot (`first-chart`) |
| Strings on an axis without `time` are categories; where each is an ISO instant with a time, DEV asks whether `time` was meant | ADR-0052 | Unit (jsdom instants) |
| A fixed `domain` and a `LimitLine` or `LimitBand` along time take a `Date` | ADR-0052 | Unit (jsdom instants), type check, Screenshot (`along-time`) |
| A series on a time axis that begins with milliseconds is read as milliseconds alone; a `Date` or a string after them is not drawn, and DEV names its row | ADR-0052 | Unit (jsdom instants) |
| Numbers on a time axis go as they come: one accessor call per series tells its kind, and materialisation reads a million of them in the time it did (8.3 ms before, 8.4 ms after, the fastest of sixty runs each in Node) | ADR-0052 | Unit (materialisation); measured once, Oct. 2026 |

## The layout engine

| Capability | Rule | Proved at |
|---|---|---|
| Plot area = container − legend − bands − padding | R-3.1 | Unit (layout) |
| Bands stack from the inside outwards, with a fixed joint | R-3.2 | Unit (layout), Screenshot (`axes`) |
| A measuring pass over a single hidden measuring span | R-3.3 | Unit (layout, with a measuring stub) |
| Edge collision of the X labels: shift rather than clip | R-3.3 | Unit (layout) |
| Collision between X labels, measured: generated ticks ask for fewer while two remain, then every k-th is kept; a time axis gets at least two, a narrow one below four ticks a denser step while its labels stand apart | — | Unit (layout) |
| Named X ticks (categories): a name on two lines, the band a line higher, before any is left out, and again at every thinning | — | Unit (layout), Screenshot (`pareto`) |
| Y limit labels closer than a line move apart; a tick label they would half cover is left out | — | Unit (layout), Screenshot (`bands-limits-and-cells`, `limits-and-state`) |
| Y limit labels that would widen the band past a fifth of the chart stand inside the plot, at its far edge | — | Unit (layout) |
| Whole-number band sizes with hysteresis per band | R-3.4 | Unit (layout), Manual (live mode) |
| Grid lines on half pixels | R-3.5 | Manual |

## `Line`

| Capability | Rule | Proved at |
|---|---|---|
| One `Path2D`, one `stroke()` per series | R-2.12 | Manual (benchmark) |
| Gaps produce a `moveTo`, not separate strokes | R-2.12 | Interaction, Screenshot |
| Clipping to the plot area; a marker by its centre, whole on the edge | R-2.13 | Unit (draw), Manual |
| `lineJoin`/`lineCap` round | R-4.4 | Manual |
| `strokeWidth`, `dash`, `color` | 4.3 | Screenshot |
| Palette `--uc-series-N` by name, in order on first mounting | 4.3 | Unit (scene), Screenshot |
| Markers `auto` / `always` / `never` | R-4.5 | Screenshot (`configuration`) |
| A point between two gaps (or a gap and the edge) keeps its marker at any point count; only `never` drops it | R-4.5 | Unit (draw), Screenshot (`multi-series`) |
| Binding through `xAxisId` / `yAxisId` | R-4.12 | Interaction (`axes`), Screenshot |
| `step`: sample-and-hold, a gap ends the hold at its x | Q22 | Unit (draw), Screenshot (`step`) |
| `step`: the tooltip reports the sample the hold began with | Q22 | Unit (jsdom scene) |
| Downsampling above two points per pixel column: first, min, max and last per column, a gap kept; only the window of the x domain and one point beyond each edge | Q20 | Unit (downsample), Screenshot (`gestures-and-keys`, unchanged by it) |
| The tooltip searches the raw data, not what the drawing kept | Q20 | Unit (jsdom scene) |
| `maxGap`: a step between readings longer than it breaks the stroke, one of exactly `maxGap` does not; a `step` hold ends `maxGap` after its reading; a reading between two gaps keeps its marker; a pointer farther than `maxGap` from the nearest reading finds no hit; the gap survives downsampling; off by default | — | Unit (maxGapDraw, maxGapHit, thinningGaps: a day of seconds thinned to 1000 px draws a 60 s hole as one break and nothing else), Screenshot (`an-outage`) |

## `Area`

| Capability | Rule | Proved at |
|---|---|---|
| Fill down to baseline 0 when none is given | ADR-0002 | Unit (materialisation, scene), Screenshot (`filled`) |
| A band area between two values, `baseline` and `value` | 4.3 | Screenshot (`mixed`, `corridor`) |
| The tooltip and the readout write a corridor "baseline – value", as the data table does | — | Unit (jsdom floatingBar) |
| The baseline pulls its Y axis' value range | R-4.13 | Unit (materialisation, scene) |
| Fill and outline as separate paths | R-2.12 | Screenshot (`mixed`) |
| A gap produces a hole, not a straight line across it | R-2.5 | Screenshot (`mixed`, `corridor`) |
| A point between two gaps is a stroke from its foot to its value, with or without an outline | Q23 | Unit (draw) |
| `fillOpacity`, `strokeWidth` (0 leaves the outline out) | 4.3 | Screenshot (`filled`, `corridor`, light and dark) |
| `dash` on the outline only; the fill and a lone point's stroke stay solid | Q11 | Unit (draw) |
| `verdict`: a role the theme resolves | Q11 | Unit (jsdom tone) |
| Downsampling as the line's, the baseline channel taken at the same points | Q20 | Unit (downsample) |
| `maxGap`: a step longer than it closes the area's section on both sides, as a missing value does; not read in a `stack` | — | Unit (maxGapDraw, thinningGaps), Screenshot (`an-outage`) |
| `stack`: areas of one id stand on the ones registered before, the stack below as their baseline channel; a gap stacks as zero; downsampled after stacking, each member keeping its own extremes per pixel column | charts-stacking K1-K3 | Unit (stack, jsdom stacking), Screenshot (`stacked`) |
| Below a stacked area's outline a 1px line in the ground's colour parts its fill from the member above, in both encodings | charts-stacking 04 | Unit (draw), Screenshot (`stacked`) |

## `Bar`

| Capability | Rule | Proved at |
|---|---|---|
| The step width = the smallest X distance | ADR-0002 | Unit (bars) |
| Uneven distances: the smallest gap applies | ADR-0002 | Unit (bars) |
| One point / all X values equal: a substitute from the value range | ADR-0002 | Unit (bars) |
| `barWidth` as a fraction of the step width | 4.3 | Unit (bars), Screenshot (`mixed`, `grouped`) |
| Bars on the same X axis stand side by side | ADR-0002 | Unit (bars), Screenshot (`mixed`, `grouped`) |
| A group shares the step width and the width fraction | ADR-0002 | Unit (bars) |
| Different `barWidth` within a group: DEV warning | ADR-0002 | Unit (scene) |
| The group as a whole centred on the X value | ADR-0002 | Unit (bars) |
| Monthly bars on `Date` rows: a tick under each bar, on the month's local boundary | — | Unit (bar time ticks), jsdom (bar time ticks), Screenshot (`bar`) |
| Grouping in registration order | R-2.1 | Unit (bars) |
| Bars on other X axes do not count towards the group | ADR-0002 | Unit (bars) |
| The foot at 0, with 0 inside the Y axis' value range; negative values hang below it | R-4.13 | Unit (scene), Screenshot (`deviation`) |
| `baseline`: a bar floating from one value to another, either way up, in the baseline channel; both edges enter the value range and zero only without a baseline; a gap in either edge leaves the bar out; in a stack it is not read | — | Unit (floatingBar, materialisation), Type (floatingBar), Screenshot (`waterfall`) |
| A waterfall from a running sum and one `Bar`; its tooltip, readout and data table name each step by both edges, no helper series | — | Unit (jsdom floatingBar), Screenshot (`waterfall`) |
| Error bars: a thin floating `Bar` for the interval (`baseline` the lower bound, `value` the upper) and a `Scatter` for the mean; the tooltip names the interval by both bounds and the mean by its value, and no text says "quartile" | — | Unit (jsdom errorBars), Screenshot (`error-bars`) |
| A range bar, a minimum to a maximum per hour, is the same floating `Bar` with a `baseline` | — | Unit (jsdom floatingBar) |
| Half a step width left and right inside the X value range | ADR-0002 | Unit (scene), Screenshot (`mixed`) |
| One `Path2D`, one `fill()` per series | R-2.12 | Manual (benchmark) |
| A gap leaves its bar out | R-2.5 | Screenshot (`mixed`) |
| `verdict`: a role the theme resolves | Q11 | Unit (jsdom tone) |
| The hover marker sits at the head, not at the foot | R-4.7 | Interaction (`mixed`) |
| `stack`: bars of one id stand on each other in registration order, one place in the group; a gap stacks as zero and is no hit; negative values stack downward from zero apart from the positive | charts-stacking K1-K3 | Unit (stack, bars, draw, jsdom stacking), Screenshot (`stacked`) |
| A stack's extent from its foot to its highest top; a hidden member gives up its place | charts-stacking K2 | Unit (jsdom stacking) |
| `normalize` on any member, a hidden one too: every x of the stack sums to 100 %, the y axis reads in percent without a `tickFormat` (the sign from the wording); a line on that axis keeps its own values | charts-stacking K5 | Unit (stack, jsdom stacking), Screenshot (`percent`) |
| A Bar and an Area with the same id stack on each other - the key is the id and the two axes, not the kind | charts-stacking K1 | Unit (stack) |
| Between two stacked bars a 1px line in the ground's colour - `Canvas` under forced colours -, in both encodings; none on the baseline | charts-stacking 04 | Unit (draw), Screenshot (`stacked`, `percent`) |
| Under forced colours and `encoding="marks"` a stack's members are told apart by their hatches | C3, C4 | Manual (both stacked examples, forced colours emulated) |
| Under a `YAxis` with a `value` the bars grow along x: names on the left, unrotated, the first at the top, cut with an ellipsis at 40 % of the width; groups, stacks, limits, tooltip, keys and data table as on upright bars | ADR-0085 | Unit (jsdom turned), Screenshot (`ranking`, `stacked-ranking`), Interaction (`ranking`) |
| Any other kind there is named in development and not drawn; `zoomable` and `onRange` do not apply; `value` on both axes is an error | ADR-0085 | Unit (jsdom turned) |

## `BoxPlot`

| Capability | Rule | Proved at |
|---|---|---|
| Five numbers the caller brings, none computed; named for what they are | box-plot B2, B8 | Unit (materialize, jsdom boxPlot) |
| The further numbers in named channels, null for every other kind | ADR-0011 | Unit (materialize) |
| On the numeric x axis, `boxWidth` a fraction of the step; in one group with bars | ADR-0002 | Screenshot (`minimal`, `over-time`) |
| The y extent spans the whisker ends; a missing median is a gap, drawn, hit and counted nowhere | R-2.5 | Unit (materialize, jsdom boxPlot) |
| Tooltip, readout and data table top to bottom as drawn, in `format` or `tickFormat` | box-plot B9 | Unit (jsdom boxPlot) |
| The arrows walk box to box; the marker on the median | box-plot B11 | Unit (jsdom boxPlot) |
| English and German wording | ADR-0031 | Unit (jsdom boxPlot) |
| Fill at 0.18 (as `Area`) with a full outline, median 2px, whisker caps half the box wide, mean a 3.5px ×, outliers r 3 (as `Scatter`), notch depth 0.2 | box-plot B12, 05 | Screenshot (`minimal`, `over-time`) |
| Several box series side by side in the step; boxes and bars on one x axis share one group | ADR-0002 | Unit (jsdom boxPlot), Screenshot (`grouped`, `objective`) |
| The hover marker on the median of its own box; the crosshair on the x value | box-plot B11 | Unit (jsdom boxPlot) |
| Hidden (by `name`, through the view): out of drawing, hit and extent, the legend entry stays; a bar's hatched swatch under encoding by marks | R-4.13, C3, ADR-0047 | Unit (jsdom boxPlot) |
| Mixed with `Line` and `LimitLine`; `verdict` per series | Q11 | Screenshot (`objective`, `detailed`) |
| `outliers`: a list per box in two named channels - values flat, offsets per box -, null without it and for every other kind | ADR-0040 | Unit (materialize) |
| Outliers drawn in the box's colour on its centre line, filled; beyond three IQR of the box's own quartiles a ring; in the extent, hidden with their box, never a hit of their own | ADR-0040, B12 | Unit (materialize, jsdom boxPlot), Screenshot (`outliers`) |
| Tooltip and table: a count and the values top to bottom, cut after five; a row and a column only where given | box-plot B9 | Unit (jsdom boxPlot) |
| `mean` a small ×, `notchLower` + `notchUpper` a waist in the outline, `count` read and not drawn; mean and notch in the extent | box-plot B8, B12 | Unit (materialize), Screenshot (`mean-and-notches`) |
| Mean, notch and n: a tooltip row and a table column each, only where given, in both wordings | box-plot B9 | Unit (jsdom boxPlot) |
| One notch bound without the other: DEV warning once, no notch drawn; numbers out of order: DEV warning once, drawn as given | box-plot 04 | Unit (jsdom boxPlot) |
| 1px outline, whiskers and caps on half pixels, the 2px median on whole ones; a whisker on the grid line of its x; boxes side by side 3px apart | R-3.5, box-plot 05 | Screenshot (every `boxplot` example) |
| Colours from the theme, light and dark; under forced colours the text colour | Q11, C4 | Screenshot (`minimal`, `over-time`), Manual (forced colours emulated) |

## `Scatter`

| Capability | Rule | Proved at |
|---|---|---|
| Points without a connecting path | 4.3 | Screenshot (`mixed`, `measurements`) |
| `radius` | 4.3 | Screenshot (`measurements`, `over-a-course`) |
| `verdict`: a role the theme resolves, not a colour value | 4.3 | Screenshot (`over-a-course`, light and dark) |
| One `Path2D`, one `fill()` per series | R-2.12 | Manual (benchmark) |
| A gap leaves its point out | R-2.5 | Screenshot (`mixed`) |
| Deliberately without the line's marker policy | — | type check |

## `StateBand`

| Capability | Rule | Proved at |
|---|---|---|
| A state is a number: the index into the state list | ADR-0007 | Unit (scene), type check |
| A segment from one point to the next, the last to the chart's latest reading (one median step past the band's own last point where that is the latest), never beyond the domain | — | Unit (state), Unit (open points in the scene) |
| A hit: the segment under the pointer; a boundary belongs to the segment that begins there | R-4.6 | Unit (state) |
| A gap interrupts the band without changing the segments beside it | R-2.5 | Unit (state) |
| The track in the Y axis' domain units; it does not pull its axis | — | Unit (limits and bands in the scene), Interaction (every track answers for itself), Screenshot (`under-a-course`) |
| Without `laneFrom`/`laneTo` the band fills its Y axis' whole domain | — | Screenshot (`shift`) |
| The legend explains states, not series | R-4.11 | Unit (limits and bands in the scene), Screenshot (`shift`) |
| A state shared by several bands highlights all of them on legend hover | R-4.11 | Unit (limits and bands in the scene) |
| No place in the palette: the next line gets the first colour | R-2.1 | Unit (limits and bands in the scene), Screenshot (`under-a-course`, `limits-and-state`) |
| The tooltip names the state, not its code | R-4.8 | Interaction |
| Rendering in light and dark | — | Screenshot (`limits-and-state`, `shift`, `under-a-course`) |

## `Matrix`

| Capability | Rule | Proved at |
|---|---|---|
| The colour is `level`, its own named channel; `value` is the row, as it is the y position on every kind | ADR-0011, ADR-0048 | Unit (limits and bands in the scene) |
| The cell edge from the smallest distance, in both dimensions; a substitute from the domain | ADR-0002 | Unit (cells) |
| A hit: the cell under the pointer, in both dimensions; a gap never hits | R-4.6 | Unit (cells) |
| A single row stays a point value range | R-4.13 | Unit (limits and bands in the scene) |
| Colouring as a gradient or from a limit set | ADR-0006 | Screenshot (`matrix`) |
| The tooltip carries the level, not the row number; a render prop reads it as `level`, the row as `yValue` | R-4.8 | Interaction, Unit (jsdom tooltip format) |
| `labels`: each cell writes its level in the matrix' `format`, in the tick size, in the text colour over a halo of the ground colour; none where its width plus 4 px and its line height plus 2 px do not fit, none for a hole, dimmed with the cell; off by default | ADR-0011 | Unit (matrix labels), Screenshot (`correlation-read`) |
| The legend chip shows the gradient's or the limit set's colours, the tooltip chip the cell's; no place in the palette | R-4.11 | Unit (limits and bands in the scene; jsdom scene) |
| A gradient's legend entry is a colour bar: its steps in a row (hatched under `encoding="marks"`), 160 px or the legend's width where narrower, the range's two ends written under it and the inner edges at every k-th where they fit, in the matrix' `format`; the values are hidden from assistive technology and the entry's name gains the range; an assessment keeps its chip | — | Unit (colour bar, jsdom legend bar, picture), Screenshot (`gradient`) |

## `LimitLine` / `LimitBand`

| Capability | Rule | Proved at |
|---|---|---|
| A limit is a rule with a severity; the colour follows the severity | ADR-0006 | Unit (limit), Screenshot (`limits-and-state`) |
| The same rule as in `@umriss-ui/core` | ADR-0006 | Unit (limit conformance, in `packages/core`) |
| The role specification, control limit or zone, each with its own stroke | ADR-0008 | Screenshot (`control-chart`) |
| It pulls its axis' value range, unless it expressly does not want to | R-4.13 | Unit (limits and bands in the scene) |
| A band takes up both edges; an axis without a series takes its own from its limits | R-4.13 | Unit (limits and bands in the scene) |
| No limit in the legend | R-4.11 | Unit (limits and bands in the scene) |
| Without `axisId` the axis its orientation names; an unknown axis is a DEV error, as for a series | R-4.12 | Unit (limit line, scene) |
| The label of an x limit stands in the row of the tick labels, set as they are | — | Unit (layout) |
| The summary names each labelled limit with its value in its axis' format, a band's edges as one value | — | Unit (jsdom tooltip limits) |
| Along x a limit's label that would cover another moves on; a limit stretches no category axis, and one outside the categories has no label and is named in development | ADR-0085 | Unit (jsdom turned) |

## `ControlChart`

| Capability | Rule | Proved at |
|---|---|---|
| Composition without drawing code of its own | ADR-0008 | Interaction (everything on the series layer, nothing on the overlay) |
| Limits from a named reference window or given, never from everything visible | ADR-0008 | Unit (control limits) |
| Sigma from the mean moving range | — | Unit (control limits) |
| Four rules after Nelson, each switchable off, run lengths as parameters | — | Unit (control limits) |
| Zone lines at one and two sigma | — | Unit (control limits), Screenshot (`control-chart`) |
| No text brought along: the labelling of the limits and the name of the violations come from the caller | — | Unit (jsdom, control chart) |
| A constant reference window (sigma 0): no outlier and no two-of-three, and a DEV warning that the limits are degenerate | — | Unit (control limits) |
| The violations as data through `onViolations`, once per change of their content; an inline `value` function and origin recompute nothing | — | Unit (jsdom, control chart violations) |
| `verdict` colours the line; the violations stay "alarm" | Q11 | Unit (jsdom tone) |

## The working-time axis (`calendar`)

| Capability | Rule | Proved at |
|---|---|---|
| The calendar sorted and merged; empty, reversed and infinite intervals fall away | — | Unit (working time) |
| Wall clock ↔ working time, monotonic; removed time becomes a gap | ADR-0001 | Unit (working time, limits and bands in the scene) |
| Ticks in wall-clock time on the time axis' local boundaries, mapped afterwards | — | Unit (time axis, layout under Europe/Berlin), Screenshot (`working-time`) |
| Explicit `ticks` and x limits named on the wall clock and mapped like the data | — | Unit (layout, limits and bands in the scene, jsdom scene) |
| One break mark per removed span | — | Unit (working time), Screenshot (`working-time`) |
| The time axis' labels, independent of the locale; `tickFormat` gets the wall clock | Q15 | Unit (layout, time axis) |

## `pareto`

| Capability | Rule | Proved at |
|---|---|---|
| Sorted descending, ties stable through the input index | — | Unit (Pareto) |
| Share and cumulative share, exactly 1 at the last entry | — | Unit (Pareto) |
| The crossing of the cutoff; an entry exactly on it counts | — | Unit (Pareto) |
| The remainder collected and always last; a collecting rank requires `remainderName` | — | Unit (Pareto) |
| Categories as indices on the numeric X axis | ADR-0002 | Screenshot (`pareto`) |

## `bin`

| Capability | Rule | Proved at |
|---|---|---|
| Rows of `from`, `to`, middle `x` and `count` for a `Bar` on the numeric X axis | ADR-0002 | Unit (bin) |
| Nice edges on the 1-2-5 grid for a width or a count; none for no values | — | Unit (bin) |
| A value on an edge falls into the bin the edge starts; the last bin is closed | — | Unit (bin) |
| A given domain is taken as it is; values outside it and values that are not finite are left out | — | Unit (bin) |
| The values may be a typed array (`Float64Array`, `Int32Array`), read by index | — | Unit (binTyped), Type (`binTyped.test-d`) |

## `Tooltip`

| Capability | Rule | Proved at |
|---|---|---|
| A binary search per series in its own axis space | R-4.6 | Unit (hit), Interaction |
| Comparison between series always in pixel space | R-4.6 | Interaction (`axes`) |
| Gaps are not hits | R-4.6 | Interaction |
| The crosshair snaps onto the data point | R-4.7 | Interaction (overlay pixels) |
| Mode `"x"` with 4 px grouping | R-4.7 | Interaction |
| Mode `"nearest"` | 4.4 | Screenshot (`configuration`), Manual |
| `"nearest"`: a point within 12 px wins over the band or cell under the pointer; a scatter is measured in x and y | 4.4 | Unit (hit, jsdom scene), Interaction (`measurements`) |
| A chart of bands or cells only anchors crosshair and tooltip at the pointer | R-4.7 | Unit (jsdom scene) |
| The built-in tooltip, numbers in mono with tabular figures | R-4.8 | Interaction, Manual |
| A value in its y axis' `tickFormat`, the default without one; with several x axes each point's own x value in its own axis' format | R-4.8 | Unit (jsdom tooltip) |
| A series' own `format` before its y axis' `tickFormat`, a matrix' value included; `ControlChart` passes it to its line and its violations | Q16 | Unit (jsdom tooltip, jsdom control chart), Screenshot (`value-format`) |
| A stack: each series' own value (a normalised one's share), and the stack's total as its last row - in the series' `format` where the stack is normalised; the readout the same, the totals last | charts-stacking K4 | Unit (jsdom stacking) |
| `"nearest"` over a stack: the segment under the pointer, not the nearest top; at a shared edge the upper one, so the keys reach a segment of zero height | charts-stacking K4 | Unit (jsdom stacking) |
| A render prop gets each stacked point's own value in `yValue` and no total - it sums the points itself | charts-stacking K4 | Unit (jsdom stacking) |
| A render prop gets the lower edge of a `Bar` or an `Area` outside a stack in `baseline`, `yValue` being the upper; a stack's foot is never put there | — | Unit (jsdom floatingBar) |
| `limits`: a row per labelled limit of the hit's y axis, its label and value in that axis' format; the readout the same; off by default | — | Unit (jsdom tooltip limits) |
| A render prop for one's own content | 4.4 | Screenshot (`configuration`), Manual |
| 12 px beside the crosshair, flipping at the edge, clamped vertically | R-4.9 | Interaction |
| Leaving the plot area and a window `blur` end the hover | R-4.10 | Interaction |
| `prefers-reduced-motion` switches the transition off | R-7.6 | Manual |

## `Legend`

| Capability | Rule | Proved at |
|---|---|---|
| `placement="top" \| "bottom"`, above without one | R-4.11 | Screenshot (`multi-series`, `configuration`, `above-or-below`) |
| `placement="left" \| "right"`: the entries in a column beside the plot, as wide as the longest up to a quarter of the chart, a longer name wrapping under its own text, as tall as the plot and scrolling; toggling, highlight, "Show data" and the Tab order as above; in a chart narrower than 480 px it stands above the plot as `top` | — | Unit (jsdom legend side), Screenshot (`beside-the-plot`) |
| A colour chip plus a name per series; a gradient-coloured matrix' entry shows a colour bar instead, with the range's values (see `Matrix`) | R-4.11 | Unit (jsdom), Screenshot |
| Hover highlights the series, the others at 0.25 alpha | R-4.11 | Manual |
| Toggles by default: every entry of a named series is a button with `aria-pressed`, a click hides or shows it at once through the view; a state's entry hides every band showing it; a series without a name has no button | ADR-0047, component-view Q9, Q10 | Unit (scene, jsdom legend toggle), Screenshot (`hide-a-series`) |
| Never every series hidden: hiding the last one visible - by a click or a setter - shows all; a view set with `setView` is taken as given | component-view, legend gestures | Unit (view, jsdom legend toggle) |
| A hidden series keeps its entry, drawn back, and its colour; a state's entry only when every band showing it is hidden | Q17 | Unit (scene, jsdom legend toggle), Screenshot (`hide-a-series`) |

## `DataTable`

| Capability | Rule | Proved at |
|---|---|---|
| A disclosure key "Show data"/"Hide data" with `aria-expanded`, at the end of the legend, on a line of its own without one | charts-alternatives C1 | Unit (jsdom data table), Screenshot (`data-table`, `a-week-as-a-table`) |
| The table lies over the plot area; the plot keeps its size and is hidden meanwhile | C1 | Screenshot (`open-data-table`, `open-a-week-as-a-table`) |
| The visible domain only; the x in the first column (the axis `label`, else "Position"), then one column per visible series | C1 | Unit (table, jsdom data table) |
| Each value in the tooltip's format - the series' `format`, else its y axis' `tickFormat`; a gap and a missing reading leave the cell empty; a state by its name; a corridor by both edges | C1 | Unit (jsdom data table) |
| A stacked series lists its own value, not its top; the stack's total follows its last member, in the tooltip's format (a normalised stack's total is the readings' sum, not 100%), found by the row's x so a thinned table keeps it | charts-stacking K4, charts-stack-total-in-table | Unit (jsdom stacking) |
| The series of one x axis merged on their x; a matrix in a table of its own, by column and row | C1 | Unit (table) |
| Above 500 rows the downsampled course - first, lowest, highest and last per stretch; a state band its changes of state, as the keys walk it -, and the caption says from how many readings | C2, charts-alternatives 04 | Unit (table, jsdom data table), Screenshot (`open-a-week-as-a-table`) |
| Column and row headings (`scope`), a caption, the scrolling panel a tab stop of its own; axe clean | C1 | Unit (jsdom data table), Accessibility |
| Its words from the chart's wording, German beside them | C5 | Unit (table, jsdom data table) |

## Theme

| Capability | Rule | Proved at |
|---|---|---|
| Coupling only through `--uc-*` with a `--u-*` fallback | R-1.6 | Screenshot (light/dark) |
| `getComputedStyle` once per chart, never in the draw loop | R-1.7 | Manual (code review, benchmark) |
| A MutationObserver on `documentElement` | R-1.7 | Interaction (theme switch) |
| `invalidateTheme()` | R-1.7 | Manual |
| Dark mode without code of its own | R-1.8 | Screenshot (dark) |
| Under `forced-colors: active` the theme resolves to system colours - `CanvasText` for text, axes and every series, `Canvas` for the ground, `GrayText` for the grid, `Highlight` for warning and alarm; a caller's colour becomes `CanvasText` - and encoding by marks switches on by itself, the tooltip's chips drawing the legend's marks; entering or leaving the mode reads the theme anew | charts-alternatives C4, 04 | Unit (jsdom theme, jsdom encoding), Interaction (forced colours: chip and canvas), Screenshot (forced colours × 4 examples) |

## Performance (R-5, reference run)

Measured on a current desktop browser (Chromium headless, Apple Silicon), three
series, through the demo build's benchmark page - the median of five loads per
row. Re-measured in `charts-long-series` 03 on one machine on one day, before
and after the automatic downsampling of lines and areas, so the two columns
compare; the first reference run's figures were of the same order as the
"before" column.

**What was measured is stated with it.** The figures of the first reference run
held for three lines. A filled area and a rectangle per point are different work
from a stroked path, so both are reported and the benchmark page can be switched
between the two sets.

Series kinds: **lines** = three `Line`. **Mixed** = one `Bar`, one `Area`, one
`Line`.

| Data volume | Set | Materialisation | Series draw | Series draw without downsampling | FPS on hover |
|---|---|---|---|---|---|
| 3 × 1,000 | lines | 0.1 ms | 0.1 ms | 0.3 ms | 60 |
| 3 × 1,000 | mixed | 0.1 ms | 0.3 ms | 0.3 ms | 60 |
| 3 × 100,000 | lines | 8.3 ms | 2.6 ms | 7.6 ms | 60 |
| 3 × 100,000 | mixed | 8.8 ms | 8.9 ms | 14.5 ms | 60 |
| 3 × 1,000,000 | lines | 51.4 ms | 8.2 ms | 47.0 ms | 60 |
| 3 × 1,000,000 | mixed | 52.2 ms | 57.3 ms | 100.4 ms | 60 |

The acceptance figures from R-5.2 (100k × 3: draw < 25 ms, hover ≥ 55 FPS) are met
for both sets. At 1,000 points per series nothing is thinned - any plot wider
than 500 pixels holds them at two per column or fewer - and the figures are the
same within noise. Above that a line
costs a pass over its window and a path of four points per column: the pass is
what is left of the 8 ms at a million. The mixed set keeps its bar, which is
never thinned - a rectangle per point - and that is most of its 57 ms.
Materialisation does not change: every value is still read once per point.

The second example on the benchmark page, a week of a service at one reading a
second (2 × 604,800 points, zoomable), drew the whole week in 8 to 23 ms and
a zoomed three quarters of an hour in 0.6 ms.

The hover stays at 60 FPS in every case. That is the actual statement: it draws
only the overlay layer, and the series kind changes nothing about that.

### The other series kinds at volume

The benchmark page also shows one series of each of bars, scatter, a state band
and a matrix (`kind-bars`, `kind-scatter`, `kind-state`, `kind-matrix`; a matrix
of 200 rows). "Zoomed" is a span of 400 points (400 columns for the matrix) in
the middle of the data (`zoom`). Series draw is the median of five draws, the
pointer move the mean of the handler time over 60 moves; Chromium headless, one
machine, one day.

Reference, before any change:

| Kind | Volume | Draw, whole | Draw, zoomed | Pointer move, whole | Pointer move, zoomed |
|---|---|---|---|---|---|
| Bars | 100,000 | 4.7 ms | 5.1 ms | 0.04 ms | 0.06 ms |
| Scatter | 100,000 | 18.1 ms | 0.5 ms | 0.07 ms | 0.09 ms |
| State | 100,000 | 10.4 ms | 5.4 ms | 0.08 ms | 0.05 ms |
| Matrix | 100,000 | 5.1 ms | 4.8 ms | 0.12 ms | 0.19 ms |
| Bars | 1,000,000 | 51.4 ms | 47.2 ms | 0.04 ms | 0.07 ms |
| Scatter | 1,000,000 | 146.3 ms | 4.0 ms | 0.04 ms | 0.05 ms |
| State | 1,000,000 | 52.5 ms | 50.1 ms | 0.04 ms | 0.07 ms |
| Matrix | 1,000,000 | 68.7 ms | 49.9 ms | 0.53 ms | 0.61 ms |

A pan or zoom into a small part of the data cost as much as the whole view for
bars, the state band and the matrix, and for scatter only its walk.

**Windowing bars, the state band and the matrix to the visible range: kept.**
Bars and the state band are drawn from the slice of their ascending x that can
show, with a mark's reach and one point beyond each edge (`visibleWindow`); the
matrix, whose x runs row by row and cannot be searched, leaves a cell wholly
outside the plot out of its path. Series draw while zoomed, 1,000,000 points:
bars 47.2 to 0.1 ms, state 50.1 to 0.1 ms, matrix 49.9 to 7.8 ms (the walk over
every cell remains). **Scatter is not windowed:** its rows often come unsorted,
every point of such a series is drawn today, and a window found by bisection
would drop some; its zoomed draw was 4 ms at 1,000,000 points. The whole view is
the same code path and did not move; later runs on a busier machine read higher
for both the changed and an unchanged build alike.

**A matrix hit test that does not walk every cell: dropped.** Bisecting to the
row of the pointer where the rows ascend took a pointer move at 1,000,000 cells
from 0.53 to 0.06 ms whole and from 0.61 to 0.07 ms zoomed. Half a millisecond
at a million cells is nothing a person notices, and it cost a second code path
and a remembered check of the order; the walk over every cell stays.

The hover path is not free of allocation: the hit test builds a handful of
small objects per move (candidates, the hit, its key). Measured directly in
`charts-fixes` 12 - `pointerMove` 20,000 times over three lines in jsdom -
it costs about 3 µs per move at 1,000, 100,000 and 1,000,000 points alike,
with no heap growth beyond noise; the count of points does not enter it. That is
a five-thousandth of a frame, so the objects stay and the comment at the pointer
handler says so, instead of promising none.

Live mode (10 points/s, a travelling window) holds the width of the left axis band
constant over 5 s – the hysteresis from R-3.4 works (R-5.3).

## Later

Wanted, not yet built (charts-review Q12). The entries pointing at a spec are no longer waiting for a caller (roadmap G1); the others still wait for one.

* **Line colour by limit.** A line that turns alarm-coloured above a limit; today
  a `LimitBand` and the ControlChart's violations say the same.
* **A navigator.** A small overview of the whole course under the plot, its
  window the span in view. It waits for a design session of its own (`docs/research/after-1-0/chart-navigator.md` in the repository).
* **Sankey.** What flows where, from stage to stage (ADR-0059).
* **A bullet graph.** One value against a target and bands; a component of core
  beside `Meter` (ADR-0059).
* **A treemap.** The parts of a whole in two levels (ADR-0059).

## Out

Not planned, because each contradicts a ground rule or buys little for its cost.
The reasons across all five packages stand in
[ADR-0032](../../../docs/adr/0032-what-umriss-is-not.md); the case for each one
here.

* **A band scale.** Bars sit on the numeric X axis (ADR-0002). A category is
  a place on it, and the library keeps the map (ADR-0052) - no second kind of
  scale draws it.
* **Series derived from a field of the rows.** One element per series; long
  rows are grouped before the chart (`series-from-long-rows`).
* **Aggregation.** Sums, counts and means are the application's, computed
  before the chart: what changes the number shown is not the chart's to decide
  (the Bar page, "Per month").
* **Column input.** `useChart` takes rows, not columns: a hit, `onSelect`, the
  tooltip and the data table are per row (ADR-0048). A typed column is read
  through an index array, `(_, i) => column[i]` (the Chart page, "Columns
  instead of rows"); Arrow's `getChild(name).toArray()` gives such a column.
* **Sorting rows along a numeric or time axis.** They come ascending (R-2.6),
  and DEV says where they do not; a control chart's baseline is an index range
  of the rows as given. A category axis orders its rows itself.
* **Log scale.** Plant values are read linearly; a log axis breaks the affine
  scale that the working-time axis relies on (ADR-0001). Values over decades
  are the application's `log10`, with `ticks` at 1 to 9 per decade (the Axis
  page, "Values over decades").
* **Smoothing.** A curve between samples invents values the plant never
  measured; `Line step` draws what was held.
* **A kept range.** A `selectedRange` prop, an edge to drag after release, a
  clear key: the chart reports a range and holds none (ADR-0074).
* **A lasso or a box over two axes**, and **a range on y**: the y axis does not
  zoom, and a range is a stretch of x (ADR-0074).
* **Animation.** A chart that moves on every update is harder to read, and the
  chart redraws once per change, not per frame. The loading silhouette's band
  and its one fade into the course are no exception: neither moves the data.
* **WebGL.** Downsampling keeps a week of seconds under 25 ms in 2D; a second
  renderer would double every kind.
* **Stacked lines, streamgraphs.** A line is a course, not a share: `stack`
  is on the two kinds that fill a whole of parts (charts-stacking).
* **Violin plots.** A density estimate between the values is smoothing: it
  draws values nobody measured.
* **Jittered or beeswarm points.** A random jitter gives a picture that does
  not repeat from one render to the next; a deterministic beeswarm would be a
  kind of its own.
* **Pie, donut, radar, candle.** None answers a question a data-dense screen
  asks (ADR-0059). The share of a whole is bars on a percent axis: the Pareto
  page, "Shares, not counts".
* **A fit line or regression.** A fit is a model the analyst chooses: which
  line, which band, which interval. The chart draws the rows it is given; the
  least-squares line and its 95 % band are built from `Line` and `Area` in the
  application (the Scatter page, "A fit line with its band").
* **A pen trend component.** A pen is a tag of the application's historian,
  which the chart does not know; the scales, the pen list and the second
  period are a `YAxis` per pen, core's `Checkbox` bound to `hidden` and
  `toggleSeries`, and one more `Line` (the Axis page, "A trend with pens").
* **Point opacity.** A scatter is one path and one fill, so translucent points
  do not add up where they crowd, and a fill per point breaks the
  million-point budget. Density is the application's count into cells, drawn as
  a `Matrix` with its colour bar (the Scatter page, "Where the points crowd").

## Known limits

* **Several ranges at once.** One stretch is marked at a time; a second
  gesture reports a second range, and the chart keeps neither (ADR-0074).
* **A touch range on a zoomable chart.** One finger pans there; a long press or
  a mode for it may come with a caller (ADR-0074).

* **Time zones.** umriss shows the reader's time; there is no other zone
  (ADR-0060).
* **The closure limit of change detection.** A `value` given as a function,
  `tickFormat` and the tooltip's `render` are compared by their source text,
  because inline ones are new on every render. Two functions of the same text
  that read different captured values count as equal: a value is not read
  again, an axis not relabelled. In development the chart probes a function
  held by its text, calls both on the first 1,000 rows, and warns once per series
  name when the results differ. The ways out are the value carried in the rows (a
  new data reference), or a `key` on the series that changes with it; solving it
  would mean re-running every function on every render (Q10).
  The limit holds for functions only: a `value` given as a field name is
  compared by its name, and a switched name redraws (ADR-0048).
