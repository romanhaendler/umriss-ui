/* The charts' wording (ADR-0031): a register named after what each entry
   labels, English by default. German stands behind the subpath
   `@umriss-ui/charts/wording/de`. The charts depend on nothing, so core's
   register is not borrowed - its pattern is (ADR-0019). */

/** Everything the charts put out as text. */
export interface ChartsWording {
  /** The BCP 47 tag every number and every date or time label of the chart is
      formatted in (`en-GB`, `de-DE`). The one input for the locale: the
      browser's language is not read. The clock stays 24-hour in both. */
  locale: string;
  /** What a screen reader calls the plot area that takes the keys
      (`aria-roledescription`). */
  roleDescription: string;
  /** Shown in the plot area when no visible series has a point to show. */
  empty: string;
  /** What legend, tooltip, data table and speech call the nth series given no `name`. */
  seriesWithoutName: (n: number) => string;
  /** The summary's visible series, by name; `formatted` is their count with its group separators. */
  seriesList: (names: readonly string[], formatted?: string) => string;
  /** The summary's visible stretch of the x axis, both ends formatted. */
  visibleRange: (from: string, to: string) => string;
  /** The summary's lowest and highest value of one series in that stretch. */
  seriesExtent: (name: string, min: string, max: string) => string;
  /** The labelled limits of the summary and of a data table's caption, each with its value in its axis' format
      (a band's two edges as one value). */
  limitList: (limits: readonly { name: string; value: string }[]) => string;
  /** What is read after a key: the position, then each series with its value
      (and its own x where it stands on another x axis), the emphasised one
      first. */
  readout: (x: string, rows: readonly { name: string; value: string; x: string }[]) => string;
  /** The last row of a stack in the tooltip and the readout: the sum of its
      members at the point. */
  stackTotal: string;
  /** The last line of a tooltip that has no room for all its series: how many
      are left out. `formatted` is the count with its group separators. */
  moreRows: (count: number, formatted?: string) => string;
  /** A bar's verdict in words, where its row gives one (`Bar`'s `verdict` as
      a function): after its value in the tooltip, the readout and the data
      table. */
  verdictOk: string;
  verdictWarning: string;
  verdictAlarm: string;
  /** A share in a normalised stack, its number already formatted. */
  percent: (value: string) => string;
  /** The keys that walk the chart. */
  walkHelp: string;
  /** The same keys where the rows stand along y: down and up move through them. */
  walkHelpRows: string;
  /** The key that reports the Active point - only where `onSelect` is given. */
  selectHelp: string;
  /** Said when the keyboard sets the start of a range; the x value is written in the axis' format. */
  rangeStarted: (from: string) => string;
  /** Said when the keyboard sets the end of a range. */
  rangeMade: (from: string, to: string) => string;
  /** The key that marks a range - only where `onRange` is given and a tooltip stands. */
  rangeHelp: string;
  /** The keys that zoom and pan it - only where the chart can be zoomed. */
  zoomHelp: string;
  /** The keys of the legend's entries - only where it has one to press. */
  legendHelp: string;
  /** Read out where hiding would leave nothing to see, and every series is
      shown instead. */
  allShown: string;
  /** The control over a zoomed plot that brings every zoomed axis back to
      its own domain. */
  showAll: string;
  /** The data table's disclosure key, closed and open. */
  showData: string;
  hideData: string;
  /** The heading of the table's x column where its axis has no `label`, and
      of a matrix' row column where its y axis has none. */
  positionColumn: string;
  rowColumn: string;
  /** The table's caption: the stretch of its rows, first and last position formatted. */
  tableCaption: (from: string, to: string) => string;
  /** A box's numbers, top to bottom as drawn: the tooltip's rows, the
      readout's parts and the data table's columns. */
  upperWhisker: string;
  upperQuartile: string;
  median: string;
  lowerQuartile: string;
  lowerWhisker: string;
  /** A box's outliers: the row's name, and the row's value - their count and
      the first few values, the rest counted. */
  outliers: string;
  /** The name of a ControlChart's marked points, in legend and tooltip. */
  violations: string;
  /** A box's optional readings: its mean, its notch's two bounds as one row,
      and how many values stand behind it. */
  mean: string;
  notch: string;
  count: string;
  outlierList: (values: readonly string[], more: number, formatted?: { total: string; more: string }) => string;
  /** Added to the caption where the table shows the downsampled course:
      how many readings its rows stand for. */
  downsampled: (readings: number) => string;
  /** Added to the name of a matrix' legend entry that has a colour bar: the range its colours span, both ends
      written in the matrix' format. The bar's own values are hidden from assistive technology. */
  levelRange: (from: string, to: string) => string;
}

/** The instance shipped by default. English; German is
    `GERMAN_CHARTS_WORDING` in `@umriss-ui/charts/wording/de`. A chart takes
    its own through `wording`. */
export const DEFAULT_CHARTS_WORDING: ChartsWording = {
  locale: "en-GB",
  roleDescription: "chart",
  empty: "No data",
  seriesWithoutName: (n) => `Series ${n}`,
  seriesList: (names, formatted) => `${names.length === 1 ? "1 series" : `${formatted ?? names.length} series`}: ${names.join(", ")}.`,
  visibleRange: (from, to) => `From ${from} to ${to}.`,
  seriesExtent: (name, min, max) => `${name} from ${min} to ${max}.`,
  limitList: (limits) => `Limits: ${limits.map((l) => `${l.name} ${l.value}`).join(", ")}.`,
  readout: (x, rows) => [`${x}.`, ...rows.map((r) => `${r.name} ${r.value}${r.x === "" ? "" : ` at ${r.x}`}.`)].join(" "),
  stackTotal: "Total",
  moreRows: (count, formatted) => `+${formatted ?? count} more`,
  verdictOk: "OK",
  verdictWarning: "Warning",
  verdictAlarm: "Alarm",
  percent: (value) => `${value}%`,
  walkHelp:
    "Left and right arrows move through the values, up and down change the series, Home and End go to the first and the last, Escape clears.",
  walkHelpRows:
    "Down and up arrows move through the values, left and right change the series, Home and End go to the first and the last, Escape clears.",
  selectHelp: "Enter chooses the point.",
  rangeStarted: (from) => `Range from ${from} started.`,
  rangeMade: (from, to) => `Range from ${from} to ${to}.`,
  rangeHelp: "Space sets the start and the end of a range, Escape cancels it.",
  zoomHelp: "Plus and minus zoom, Shift with left or right pans, 0 shows everything again.",
  legendHelp: "In the legend, Enter hides or shows a series, Shift+Enter shows only it.",
  allShown: "Nothing would be left to see, so every series is shown.",
  showAll: "Show all",
  showData: "Show data",
  hideData: "Hide data",
  positionColumn: "Position",
  rowColumn: "Row",
  tableCaption: (from, to) => `Rows from ${from} to ${to}.`,
  upperWhisker: "Upper whisker",
  upperQuartile: "Upper quartile",
  median: "Median",
  lowerQuartile: "Lower quartile",
  lowerWhisker: "Lower whisker",
  violations: "Outside the limits",
  outliers: "Outliers",
  mean: "Mean",
  notch: "Notch",
  count: "n",
  outlierList: (values, more, formatted) =>
    `${formatted?.total ?? values.length + more}: ${values.join(", ")}${more > 0 ? ` and ${formatted?.more ?? more} more` : ""}`,
  levelRange: (from, to) => `from ${from} to ${to}`,
  downsampled: (readings) =>
    `Downsampled from ${readings.toLocaleString("en-GB")} readings: the first, lowest, highest and last value of each stretch.`,
};
