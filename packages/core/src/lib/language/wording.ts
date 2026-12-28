/* What the library says - in exactly one place.

   Not a translation call but a register: every entry is named after what it
   labels, not after what it says. The difference is practical. A `t("clear.
   input")` asks its caller to know a key that nothing checks, and hands back
   the key itself when it is wrong. A field on a type asks nothing: whoever
   leaves it out gets the default, and whoever mistypes it gets a type error.

   English is the default and is what every component renders without a
   provider. German is shipped too, as `GERMAN_WORDING` behind the subpath
   `@umriss-ui/core/wording/de` - freight a caller takes on purpose. Both are
   typed `Wording`, so an entry added below and forgotten in either is a compile
   error rather than a missing label on a screen; what no type can catch is two
   texts drifting apart in meaning, and that is accepted as the price of
   shipping two (ADR-0019). An application overrides single entries, or hands in
   a whole object; selecting a language is not something this library does.

   Parameterised entries are functions. They carry the sentence structure a
   language happens to have - "43 of 1,204", "3 days selected" - and can
   therefore be translated without a component gluing strings together.

   The numbers and dates inside those sentences come from the FORMATS, which are
   a register of their own and follow the wording unless they are set
   (ADR-0024). */

/** Everything the library puts out as text.

    An entry with a count in its sentence also gets `formatted`, the count as
    the provider's formats write it, with their group separator. */
export interface Wording {
  /* -------- Inputs ------------------------------------------------ */
  /** The cross in the text field. */
  clearInput: string;
  /** The cross in the select and in the combobox. */
  clearSelection: string;
  /** Stepper buttons of the number field. */
  decreaseValue: string;
  increaseValue: string;

  /* -------- Combobox and multi-select ----------------------------- */
  comboboxPlaceholder: string;
  /** What a list says when a search finds nothing. */
  noMatches: string;
  /** What a list without options says: nobody has searched. */
  noOptions: string;
  multiSelectPlaceholder: string;
  multiSelectSearchPlaceholder: string;
  searchOptions: string;
  /** Group name of the option list. */
  options: string;
  /** Group name of the scope switch. */
  optionScope: string;
  optionScopeAll: string;
  /** The second scope, with the count in the text. */
  optionScopeSelected: (count: number, formatted?: string) => string;
  selectAll: string;
  selectNone: string;
  invertSelection: string;
  nothingSelected: string;
  /** The cross on a selected value in the trigger. */
  removeSelectedValue: (label: string) => string;
  /** The "+N" counter in the trigger. */
  manageMoreSelected: (count: number, formatted?: string) => string;
  /** The summary in the panel: "3 / 12". The sentence structure belongs to the
      language, even where it is only a slash here. */
  multiSelectSummary: (selected: number, total: number, formatted?: { selected: string; total: string }) => string;
  /* What the lists say through the live region (listbox-announcements):
     VoiceOver does not read an `aria-activedescendant` option's count or
     state, so the lists say them. The command palette's moving reads the
     option too, with its group as the state. */
  /** How many options stand, when a list opens or its filter changes; never
      zero - an empty list says its own empty text. Named, like the three
      below, after the moment it is spoken in: an announcement labels no
      element. */
  optionCount: (count: number, formatted?: string) => string;
  /** The option the keys moved onto, with what VoiceOver leaves out. */
  optionActive: (
    label: string,
    state: { selected?: boolean; disabled?: boolean; group?: string },
  ) => string;
  /** A value the multi-select took or gave away where no checkbox had the
      focus to say it - Enter in the search, a chip, Backspace. */
  optionAdded: (label: string) => string;
  /** The last row of a creatable combobox: the typed text, offered as the value. */
  createOption: (text: string) => string;
  optionRemoved: (label: string) => string;
  /** Said after a bulk action of the panel: how many values are chosen now. */
  selectionCount: (count: number, formatted?: string) => string;

  /* -------- Command palette --------------------------------------- */
  /* Entries of its own, not the combobox's. `noMatches` belongs there: the
     window here finds FINDS, and the glossary rule (CONTEXT.md, "Finding")
     keeps that word apart from the charts' HIT, which is what hit-testing
     returns. Two meanings, one grep - exactly the case a register like this
     exists to prevent. */
  /** What stands in the empty field. */
  palettePlaceholder: string;
  /** Accessible name of the field. Deliberately kept apart from the
      placeholder - whoever labels the field differently does not thereby
      rename the window. */
  paletteField: string;
  /** Accessible name of the window. */
  palettePanel: string;
  /** Accessible name of the list of finds. */
  paletteList: string;
  /** The one line when the query finds nothing. */
  paletteNoFinds: string;
  /** What the screen reader hears when the number of finds changes. */
  paletteFindCount: (count: number, formatted?: string) => string;
  /** The last line when more finds exist than `maxFinds` lets stand. */
  paletteMoreFinds: (count: number, formatted?: string) => string;
  /** The three key hints in the footer, each the text beside the key. */
  paletteHintMove: string;
  paletteHintChoose: string;
  paletteHintClose: string;
  /** The legend on the Escape key. The arrows and the return key are glyphs and
      therefore do not stand here; "Esc" is a word and is called something else
      elsewhere. */
  paletteKeyEsc: string;

  /* -------- Date and time ----------------------------------------- */
  datePlaceholder: string;
  /** Accessible name of the panel. Deliberately kept apart from the
      placeholder: whoever labels the field differently does not thereby rename
      the dialog. */
  datePanel: string;
  dateClear: string;
  /** The name of the DatePicker panel's typed field. */
  typeDate: string;
  /** Announced when the text typed or pasted into a time field is no time. */
  notATime: string;
  /** Said with a required field whose role cannot carry `aria-required`: the pickers' triggers. */
  requiredHint: string;
  /** Said under the ColorPicker's hex field when what was entered is no colour. */
  notAColor: string;
  /** Announced when the typed text is no date. */
  notADate: string;
  /** Announced when the typed date lies outside `min` and `max`; each bound is written in the formats in use, `null` where there is none. */
  dateOutOfRange: (min: string | null, max: string | null) => string;
  dateTimePlaceholder: string;
  dateTimePanel: string;
  dateTimeClear: string;
  dateRangePlaceholder: string;
  dateRangePanel: string;
  dateRangeClear: string;
  /** Accessible name of the panel in the range with time of day. */
  dateTimeRangePanel: string;
  /** The clearing x of the range with time - kept apart from the range without,
      so that an application can call the two differently. */
  dateTimeRangeClear: string;

  /* -------- Colour ------------------------------------------------ */
  colorPlaceholder: string;
  /** The name of the ColorPicker trigger where nothing else names it: the colour as hex, or `null` for none. */
  colorTrigger: (hex: string | null) => string;
  /** Accessible name of the ColorPicker panel, where its field names it no other way. */
  colorPanel: string;
  /** The name and the visible label of the hex field. */
  colorHex: string;
  colorBefore: string;
  colorAfter: string;
  /** Stands for no colour in the strip that compares the colour the panel opened with and the colour now. */
  colorNone: string;
  /** The strip as one sentence, for a screen reader. */
  colorBeforeAfter: (before: string, after: string) => string;
  colorDone: string;
  /** Name of the row of the application's own colours. */
  colorSwatches: string;
  /** The name of core's light surface in the contrast readout. */
  colorSurfaceLight: string;
  /** The name of core's dark surface in the contrast readout. */
  colorSurfaceDark: string;
  /** The verdict of the contrast readout at 3:1 and above, and below it; words, so that the colour is not the only sign. */
  colorPass: string;
  colorFail: string;
  /** Names of the red, green and blue fields of the ColorPicker panel. */
  colorRed: string;
  colorGreen: string;
  colorBlue: string;
  /** The button that picks a colour from the screen. */
  colorEyedropper: string;
  /** Names of the square and the hue strip, the square's role description, and what they say as value. */
  colorSquare: string;
  colorSquareRole: string;
  colorSquareValue: (saturation: number, brightness: number) => string;
  colorHue: string;
  colorHueValue: (degrees: number) => string;
  previousMonth: string;
  nextMonth: string;
  /** Name of the calendar head's month list. */
  monthSelect: string;
  /** Name of the calendar head's year list. */
  yearSelect: string;
  /** Group name of the preset column. */
  quickSelect: string;
  today: string;
  now: string;
  clear: string;
  apply: string;
  allDay: string;
  timeOfDay: string;
  hour: string;
  minute: string;
  second: string;
  /** Header of the two time columns in the range with time of day. */
  sideFrom: string;
  sideTo: string;
  /** Accessible names of the two thumbs of a RangeSlider. */
  rangeSliderFrom: string;
  rangeSliderTo: string;
  /** Accessible name of the time fields, per side. */
  startHour: string;
  startMinute: string;
  startSecond: string;
  endHour: string;
  endMinute: string;
  endSecond: string;
  /** Stepper buttons of a time field; the label comes from above. */
  timeFieldIncrease: (field: string) => string;
  timeFieldDecrease: (field: string) => string;
  /** Said when a picker takes a new value; the text is the value as the field shows it. */
  pickerPicked: (value: string) => string;
  /** Footer of the range panels. */
  chooseStartDate: string;
  chooseEndDate: string;
  /** "3 days" or "1 day" - the plural belongs to the language. */
  days: (count: number, formatted?: string) => string;
  /** "3 days selected" */
  daysSelected: (count: number, formatted?: string) => string;
  /** "17.03. – 19.03. · 3 days" while dragging; the dates come from the
      formats. */
  rangePreview: (from: string, to: string, count: number, formatted?: string) => string;
  /** "3 days (all day)" */
  daysAllDay: (count: number, formatted?: string) => string;
  /** "Duration: 1 day 2 hrs 30 min" */
  duration: (parts: readonly string[]) => string;
  hoursShort: (count: number, formatted?: string) => string;
  minutesShort: (count: number, formatted?: string) => string;
  /** Daylight-saving change: the hour that does not exist. */
  timeMissingHint: (timeOfDay: string) => string;
  /** The same, with the side put in front ("From"/"To"). */
  timeMissingHintSide: (side: string, timeOfDay: string) => string;
  /** Daylight-saving change: the hour that occurs twice. */
  timeAmbiguousHint: string;
  timeAmbiguousHintSide: (side: string) => string;
  timeEarlier: (offset: string) => string;
  timeLater: (offset: string) => string;
  /** The calendar's weekday headers, starting at Monday. */
  weekdays: readonly string[];
  /** The quick-select ranges, in the order of PRESET_LABELS. */
  presets: {
    today: string;
    yesterday: string;
    last7Days: string;
    last30Days: string;
    thisMonth: string;
    previousMonth: string;
    thisQuarter: string;
    thisYear: string;
  };

  /* -------- Table ------------------------------------------------- */
  /* The table's older entries; @umriss-ui/table reads them from here. */
  pagination: string;
  rows: string;
  rowsPerPage: string;
  /** The page-size choice that leaves the page to the frame. */
  fit: string;
  /** "Page 2 of 7". `formatted` carries both numbers in the provider's
      formats, where the caller has them - a table over a server has "Page 1 of
      100,000". */
  pageOfPages: (page: number, total: number, formatted?: { page: string; total: string }) => string;
  /** "13–24 of 120" in the pagination bar. `formatted` carries the three
      numbers in the provider's formats, where the caller has them. */
  pageRange: (from: number, to: number, total: number, formatted?: { from: string; to: string; total: string }) => string;
  /** The names of the four steps of the pagination bar. */
  firstPage: string;
  previousPage: string;
  nextPage: string;
  lastPage: string;
  /** The two buttons in the column filter's footer. */
  filterReset: string;
  filterDone: string;

  /* -------- @umriss-ui/table --------------------------------------- */
  /* These entries belong to the table in @umriss-ui/table. They stand here and
     not in a register of that package, so that one provider switches both
     packages with ONE value - overriding a wording stays a single act. */
  /** The column menu's button. */
  columns: string;
  /** Accessible name of the list in the column menu. */
  arrangeColumns: string;
  /** The column menu's button that sets every column to the width of its content. */
  fitAllColumns: string;
  /** The two buttons that move a column in the column menu. */
  columnForward: (column: string) => string;
  columnBackward: (column: string) => string;
  /** The column menu's pin keys: to a side, and back when it is pinned there. */
  pinColumnToStart: (column: string) => string;
  pinColumnToEnd: (column: string) => string;
  unpinColumn: (column: string) => string;
  /** Said after the column menu moved a column: its place in the menu's list. */
  columnMoved: (column: string, from: number, to: number, of: number, formatted?: { from: string; to: string; of: string }) => string;
  /** Said after the column menu hid, showed or pinned a column. */
  columnHidden: (column: string) => string;
  columnShown: (column: string) => string;
  columnPinnedToStart: (column: string) => string;
  columnPinnedToEnd: (column: string) => string;
  columnUnpinned: (column: string) => string;
  /** The tooltips over those four keys: short, without the column, which
      stands in the same line. The keys' names above keep it for a screen
      reader. */
  columnForwardHint: string;
  columnBackwardHint: string;
  pinToStartHint: string;
  pinToEndHint: string;
  unpinHint: string;
  /** The export button. */
  exportLabel: string;
  /** The export button of a table in server mode, which holds and writes one page. */
  exportPageLabel: string;
  /** The status while the application prepares an export of every match. */
  exporting: string;
  /** The alert beside the export button when preparing the export failed without a message. */
  exportFailed: string;
  /** The alert beside the export button where the rows are more than one XLSX sheet holds. */
  exportTooManyRows: string;
  /** The same for the columns. */
  exportTooManyColumns: string;
  /** The export's file name, where the application names none. */
  exportFileName: string;
  /** The name of the sheet an XLSX export holds. */
  exportSheetName: string;
  /** Placeholder and accessible name of the search field. */
  tableSearchPlaceholder: string;
  tableSearchLabel: string;
  /** The filter button of a column: "Filter Region". */
  filterColumn: (column: string) => string;
  /** The same button while a condition of the column is set. */
  filterColumnActive: (column: string) => string;
  /** The tooltip over that button. */
  filterHint: string;
  /** The selection of one row, named after its row header. */
  selectRow: (row: string) => string;
  /** Said after the user changes the selection of a table in grid mode: the count. */
  tableSelectedCount: (count: number, formatted?: string) => string;
  /** Said after the user sorts by a column: "Sorted by Name, ascending". */
  sortedAscending: (column: string) => string;
  sortedDescending: (column: string) => string;
  /** Said when a column's sort is taken away. */
  sortRemoved: (column: string) => string;
  /** Said after the user folds or opens a group: "Berlin folded". */
  groupFolded: (name: string) => string;
  groupOpened: (name: string) => string;
  /** Said when the file of an export has been handed over. */
  exportDone: string;
  /** The name of a term of the text filter: "Term 1". */
  filterTerm: (index: number) => string;
  /** The selection of every row in the filtered set. */
  selectAllRows: string;
  /** The same checkbox in server mode, where the table holds one page of a server's. */
  selectAllOnPage: string;
  /** The expand button, named after the row header. */
  expandRowNamed: (row: string) => string;
  collapseRowNamed: (row: string) => string;
  /** Header of the actions column - for the screen reader, not visible. */
  rowActions: string;
  /** One action on a row: "Open: A-2041". */
  rowAction: (action: string, row: string) => string;
  /** The menu holding a row's actions. */
  rowActionsMenu: (row: string) => string;
  /** The editor of a cell in a table's grid mode, named after its column and
      its row: "Edit Budget: Marketing". */
  editCell: (column: string, row: string) => string;
  /** The button above a grid that opens an empty row to fill in, and the name
      of that row while it has none (ADR-0036). */
  newRow: string;
  /** A row draft's buttons, named with the row through `rowAction`. */
  saveRow: string;
  discardRow: string;
  /** A row's delete button, and its question once pressed: Delete? Delete / Keep. */
  deleteRow: string;
  deleteRowAsk: string;
  keepRow: string;
  /** Said where someone tries to leave a row draft unsaved. */
  saveOrDiscardFirst: string;
  /** What the screen reader hears for an absent value. Visibly a muted dash
      stands there. */
  cellAbsentValue: string;
  /** A text of nothing or of spaces only, where it would stand bare: a list
      filter's choice, a group's header. */
  blankValue: string;
  /** A boolean without a presentation of its own. */
  booleanYes: string;
  booleanNo: string;
  /** The kind of a footer number, read out before the number. */
  footerSum: string;
  footerAverage: string;
  footerMinimum: string;
  footerMaximum: string;
  footerRange: string;
  footerCount: string;
  footerDistinct: string;
  /** An aggregate the application computes itself. */
  footerAggregate: string;
  /** The grouping section of the column menu, and the menu entry per column. */
  grouping: string;
  groupBy: (label: string) => string;
  /** The grouping's tag in the table toolbar: "Grouped by" Region › Customer. */
  groupedBy: string;
  removeGrouping: string;
  removeGroupingLevel: (label: string) => string;
  foldAll: string;
  unfoldAll: string;
  /** The group of rows without a value. */
  groupNoValue: string;
  /** Beside a group repeated at the top of a page that begins inside it. */
  groupContinued: string;
  /** The fold of a group, with its value and its count. */
  foldGroup: (name: string, count: string) => string;
  unfoldGroup: (name: string, count: string) => string;
  /** The fold of a branch in a table with tree rows, named after its row -
      not `expandRowNamed`, which names the row detail's expander on the same row. */
  foldBranch: (row: string) => string;
  unfoldBranch: (row: string) => string;
  /** The line under a branch whose rows are being loaded - also announced. */
  branchLoading: (row: string) => string;
  /** Said when the rows of a branch that was loading have arrived. */
  branchLoaded: (row: string) => string;
  /** The first column of a tree's export. */
  levelColumn: string;
  /** A row shown only because a descendant matches the search or a filter. */
  pathRow: string;
  /** The footer of a tree: it sums the top level, since a parent holds its children. */
  footerTopLevel: string;
  /** The footer of a server-mode table: its sums come from the server and cover every match, not the page. Read out only. */
  footerOfMatches: string;
  /** The box that selects every row of a group. */
  selectGroup: (name: string) => string;
  /** A group of the week key: "Week 42, 2026". */
  calendarWeek: (week: number, year: number) => string;
  /** "128 entries" in the pagination bar; the plural belongs to the language. */
  entries: (count: number, formatted: string) => string;
  /** "3 selected" in the pagination bar and the table toolbar. */
  selectedCount: (count: number, formatted: string) => string;
  /** The count a bulk action names when it acts on fewer of the selected rows than are ticked, in its label: "2 of 3". */
  ofSelected: (count: string, total: string) => string;
  /** The first sentence of the offer in a server-mode table, once the page is ticked: "All 50 on this page are selected." */
  selectedOnPage: (count: number, formatted: string) => string;
  /** The button after it, for the rows the server holds: "Select all 12,400 that match". */
  selectAllMatching: (count: number, formatted: string) => string;
  /** The line once they are selected: "All 12,400 that match are selected." */
  allMatchingSelected: (count: number, formatted: string) => string;
  /** Said to a screen reader after Ctrl+C copied rows: "3 rows copied". */
  copiedRows: (count: number, formatted: string) => string;
  /** Said after Ctrl+C copied the active cell of a grid. */
  copiedCell: string;
  /** Said when the clipboard refused or is not there. */
  copyFailed: string;
  /** Empty because there are no rows. */
  noEntries: string;
  /** Empty because search and filters leave nothing - something else. */
  nothingMatchesFilters: string;

  /* Tree */
  treeSearchPlaceholder: string;
  treeNoMatches: string;
  /** Group name of the conditions in the table toolbar. */
  conditions: string;
  /** The button that removes a condition: "Remove Region: EU, US". */
  removeConditionNamed: (label: string, value: string) => string;
  /** The condition itself, which opens its filter: "Edit Region: EU, US". */
  editConditionNamed: (label: string, value: string) => string;
  /** The remainder of a long list in a condition: "+1". */
  moreValues: (count: number, formatted: string) => string;
  /** The two fields of the range filter. */
  filterFrom: string;
  filterTo: string;
  /** The condition of a range filter: "100–500", "from 100", "to 500". */
  rangeFromTo: (from: string, to: string) => string;
  rangeFrom: (from: string) => string;
  rangeTo: (to: string) => string;
  /** When "From" lies behind "To". The condition stays the last valid one. */
  rangeInvalid: string;
  /** The text filter: its operators, as the choice and in the condition. */
  textContains: string;
  textNotContains: string;
  textStartsWith: string;
  textEndsWith: string;
  textEquals: string;
  textIsEmpty: string;
  /** What joins the two terms of a text condition: the choice and the word between them. */
  textAnd: string;
  textOr: string;
  /** The labels of the operator and the value fields of a term. */
  filterOperator: string;
  filterValue: string;
  /** The name of the choice between AND and OR. */
  filterJoin: string;
  /** A term with a value in the toolbar: `starts with “foo”`. */
  textTerm: (operator: string, value: string) => string;
  /** Clears search and conditions - in the table toolbar and in the empty body. */
  resetAll: string;
  /** The button under a server-mode table's error that sends the request once more. */
  tryAgain: string;
  /** "43 of 1,204" - the numbers come from the formats. */
  filteredOfTotal: (matches: string, total: string, count: number) => string;

  /* -------- Stat, verdict, freshness ------------------------------ */
  /** The four outcomes of an assessment, as a word beside the value. Colour
      alone carries no meaning - the word stands here for that reason. One word
      serves a value above an upper limit and one below a lower one. */
  verdictOk: string;
  verdictWarning: string;
  verdictAlarm: string;
  verdictUnknown: string;
  /** What stands in the value field when there is no value. Never a zero: a zero would be a value. */
  statAbsentValue: string;
  target: string;
  /** "3.2 above target" or "1.5 below target" - the amount comes from the
      formats, which write the decimal mark. */
  deviationAbove: (amount: string) => string;
  deviationBelow: (amount: string) => string;
  deviationOnTarget: string;
  /** The three freshness states. They are a DIFFERENT axis from the verdict: a
      stale value keeps its verdict (ADR-0010). */
  freshnessFresh: string;
  freshnessStale: string;
  freshnessDisconnected: string;
  /** The quality levels that are said (ADR-0077; good is silent) - the THIRD axis, beside the verdict
      and the freshness: how far the value's source vouches for it. A bad value
      keeps its verdict and its age. */
  qualityUncertain: string;
  qualityBad: string;
  /** "As of: 3 minutes ago", where the duration comes from the formats. */
  asOfAgo: (duration: string) => string;

  /* -------- Overlays and states ----------------------------------- */
  close: string;
  closeToast: string;
  /** The count on the front toast of a closed deck; pressing it shows them all.
    The name starts with the visible text "1 / n". */
  toastDeckCount: (count: number, formatted?: string) => string;
  /** The name of the toasts' region, which Alt+T moves the focus into. */
  toastRegion: string;
  /** The visible hint at an open deck that Alt+T moves the focus into it. */
  toastShortcutHint: string;
  confirm: string;
  cancel: string;
  loading: string;
  /** Generic name of a fill-level bar, where the caller names none. */
  fillLevel: string;
  /** Generic name of a progress bar, where the caller names none. */
  progress: string;
  /** The accessible name of a breadcrumb's navigation landmark. */
  breadcrumb: string;
  /** The key that opens a breadcrumb's folded middle levels as a menu. */
  breadcrumbFolded: string;
  /** The separator between a splitter's panes, where the caller names none -
      a caller who can should name the first pane instead (APG). */
  splitter: string;
  /** A stepper's step that is behind it, said beside its label to a screen
      reader; the current step is `aria-current` and needs no word. */
  stepDone: string;
  /** A step still ahead. */
  stepUpcoming: string;
  /** A step that failed - behind the current one or the current one itself. */
  stepFailed: string;
  /** The key of a file input that takes one file - and its name where no
      field names it. */
  chooseFile: string;
  /** The same key where it takes several. */
  chooseFiles: string;
  /** The words beside the key that say the zone takes a drop. */
  dropFile: string;
  dropFiles: string;
  /** The cross beside a chosen file. */
  removeFile: (name: string) => string;
  /** A dropped file the input's `accept` does not take. */
  fileNotAccepted: (name: string) => string;
  /** A NumberInput refusing a character it cannot read. */
  numberRefused: string;
  show: string;
  hide: string;
  moreActions: string;
  /** The cross on a tag without text content. */
  remove: string;
  /** The cross on a tag with text content. */
  removeTag: (label: string) => string;

  /* -------- @umriss-ui/schedule ------------------------------------ */
  /* The schedule's entries stand here for the table's reason: one provider
     switches every package with one value. */
  /** The two findings, named on the ghost of a drag. */
  scheduleOverlap: string;
  scheduleViolatedDependency: string;
  /** The new times on the ghost: "08:15–10:00" - the times come from the
      formats. */
  scheduleGhostTimes: (from: string, to: string) => string;
  /** The parts of a subtask and a dependency, named in the tooltip. */
  scheduleLeadIn: string;
  scheduleLeadOut: string;
  scheduleDependency: string;
  /** "A-2041-1 → A-2041-2": the two subtasks a dependency joins. */
  scheduleRoute: (from: string, to: string) => string;
  /** "Overlap with A-2043-2" - the other subtask on the lane. */
  scheduleOverlapWith: (other: string) => string;
  /** "Violated dependency, 15 min short" - the amount from `minutesShort`. */
  scheduleViolatedBy: (amount: string) => string;
  /** On the ghost of a drag over a lane the subtask may not go to. */
  scheduleLaneRefused: string;
  /** On the ghost of a drag held back from a lane's blocked time. */
  scheduleBlockedTime: string;
  /** "In blocked time (Leave)" - a subtask covering its lane's blocked time,
      with the blocked time's label where it has one. */
  scheduleInBlockedTime: (label: string | undefined) => string;
  /** "Milestone: Release" - a milestone named by its label (or id), so that
      the tooltip and the spoken readout say what kind of thing it is. */
  scheduleMilestone: (name: string) => string;
  /** The chevron of a lane group's header, which folds it into one row and
      unfolds it again. The group's own label stands beside the button, so the
      name is what the ACTION is, not which group it acts on. */
  scheduleFoldGroup: string;
  scheduleUnfoldGroup: string;
  /** How many lanes a group holds, beside its name in the header. */
  scheduleLaneCount: (count: number, formatted?: string) => string;
  /** What a screen reader calls the plot that takes the keys
      (`aria-roledescription`). */
  scheduleRoleDescription: string;
  /** The plot's own name, beside the figure that carries the caller's
      `aria-label`, so the caller's name is not heard twice. */
  schedulePlotName: (label: string) => string;
  /** The plot's description (S6): the lanes, the subtasks in view, the
      visible span with both ends formatted, and the findings of the plan by
      kind. */
  scheduleSummary: (summary: {
    lanes: number;
    subtasks: number;
    from: string;
    to: string;
    overlaps: number;
    violated: number;
    /** Subtasks in blocked time; said only where there are any. */
    blocked: number;
    /** Milestones of the plan; said only where there are any. */
    milestones: number;
    /** Blocked times of the plan; said only where there are any. */
    blockedTimes: number;
  }, formatted?: { lanes: string; subtasks: string; overlaps: string; violated: string; blocked: string; milestones: string; blockedTimes: string }) => string;
  /** The present moment, in the summary and the table's caption where a now
      line is asked for. */
  scheduleNow: (at: string) => string;
  /** The span in view, said after a zoom key. */
  scheduleVisibleRange: (from: string, to: string) => string;
  /** The keys that walk the plot, select and edit - read after the summary. */
  scheduleKeyHelp: string;
  /** The same for a plan that takes no intent: nothing moves by key. */
  scheduleKeyHelpReadOnly: string;
  /** Read out after a key selected a subtask or a dependency. */
  scheduleSelected: string;
  /** Read out after a key cleared the selection. */
  scheduleNotSelected: string;
  /** Read out where a drag ended because the data no longer have its subtask. */
  scheduleDragGone: string;
  /** The disclosure key of the plan's table. */
  scheduleShowData: string;
  scheduleHideData: string;
  /** The open table's caption: the span it lists, both ends formatted, and
      whether milestones and blocked times stand among the subtasks. */
  scheduleTableCaption: (from: string, to: string, milestones?: boolean, blockedTimes?: boolean) => string;
  /** The lane groups' path, where the plan has groups. */
  scheduleColumnGroup: string;
  scheduleColumnLane: string;
  scheduleColumnTask: string;
  scheduleColumnSubtask: string;
  scheduleColumnFrom: string;
  scheduleColumnTo: string;
  scheduleColumnDuration: string;
  /** A subtask's predecessors, where it has any. */
  scheduleColumnFollows: string;
  /** A subtask's appearances and progress, where it has any. */
  scheduleColumnState: string;
  scheduleColumnFindings: string;
  /** The table's row of a lane without anything in view. */
  scheduleNothingInView: string;
  /** A subtask's appearances in words, in the table and the live region. */
  scheduleProvisional: string;
  scheduleFixed: string;
  scheduleMuted: string;
  /** Also a blocked time's end that never comes. */
  scheduleOpenEnd: string;
  /** A subtask's progress in per cent, the number already formatted. */
  scheduleProgress: (percent: string) => string;
  /** A blocked time without a start, where its start would stand. */
  scheduleOpenStart: string;
  /** The findings a tooltip counts instead of writing them out. */
  scheduleMore: (count: number, formatted?: string) => string;
  /** A plot without subtasks, milestones and blocked times. */
  scheduleEmpty: string;

  /* -------- @umriss-ui/dashboard ----------------------------------- */
  /* The dashboard's entries stand here for the table's reason: one provider
     switches every package with one value. */
  /** The editing bar's buttons and the label that says the mode is on. */
  dashboardEdit: string;
  dashboardEditing: string;
  dashboardCancel: string;
  dashboardDone: string;
  dashboardUndo: string;
  dashboardRedo: string;
  dashboardReset: string;
  /** The name of a widget's menu button: the widget's title is the thing. */
  dashboardMenu: (title: string) => string;
  /** At the top of the menu, and in the name of a head the arrow keys move. */
  dashboardPlace: (place: number, of: number, formatted?: { place: string; of: string }) => string;
  dashboardHead: (title: string, place: number, of: number, formatted?: { place: string; of: string }) => string;
  /** The description of a head in the editing mode: what the arrow keys do. */
  dashboardHeadHint: string;
  /** The name of the head of a locked widget in the editing mode. */
  dashboardHeadLocked: (title: string, place: number, of: number, formatted?: { place: string; of: string }) => string;
  /** The word beside a locked widget's size in the mode. */
  dashboardLocked: string;
  /** The disabled line in a locked widget's menu, where the sizes, the options and "Remove" would stand. */
  dashboardLockedLine: string;
  dashboardMoveStart: string;
  dashboardMoveEarlier: string;
  dashboardMoveLater: string;
  dashboardMoveEnd: string;
  dashboardRemove: string;
  /** The closed set of size names, worded once for every widget type. */
  dashboardSizes: { small: string; medium: string; wide: string; tall: string; large: string; full: string };
  /** A size's entry in a widget's menu: its name and its share of the width
      (`share` is "¼" or "5/12", empty for the whole width); `current` marks the size the widget stands at (no longer worded: the menu's radio state says it, so an entry may ignore it). */
  dashboardSizeEntry: (size: string, share: string, current?: boolean) => string;
  /** The built-in heading type: its name, its sentence in the catalogue, the
      text a new heading starts with and the label of its text field. */
  dashboardHeadingLabel: string;
  dashboardHeadingSentence: string;
  dashboardHeadingText: string;
  dashboardHeadingField: string;
  /** Said when "Done" leaves the mode and nothing was changed. */
  dashboardLeft: string;
  /** What is spoken after a change. */
  dashboardMoved: (title: string, from: number, to: number, of: number, formatted?: { from: string; to: string; of: string }) => string;
  dashboardDragCancelled: (title: string) => string;
  dashboardResized: (title: string, size: string) => string;
  dashboardRemoved: (title: string) => string;
  dashboardKept: string;
  dashboardCancelled: string;
  /** The catalogue and the options. */
  dashboardAddWidget: string;
  dashboardCatalogue: string;
  dashboardCatalogueSentence: string;
  dashboardAdd: string;
  dashboardAddType: (label: string) => string;
  dashboardFootprint: (columns: number, rows: number) => string;
  dashboardAdded: (title: string, place: number, of: number, formatted?: { place: string; of: string }) => string;
  dashboardOptions: string;
  dashboardOptionsChanged: (title: string) => string;
  dashboardEmpty: string;
  dashboardEmptyEditing: string;
  dashboardFailed: string;
  dashboardUndone: string;
  dashboardRedone: string;
  dashboardResetDone: string;

  /* -------- @umriss-ui/calculation --------------------------------- */
  /* The calculation's entries stand here for the table's reason: one provider
     switches every package with one value. */
  /** The four operators as symbols in a formula line. */
  calculationSumSymbol: string;
  calculationDifferenceSymbol: string;
  calculationProductSymbol: string;
  calculationQuotientSymbol: string;
  /** The same four as words, in the accessible sentence of a line. */
  calculationSumWord: string;
  calculationDifferenceWord: string;
  calculationProductWord: string;
  calculationQuotientWord: string;
  /** Between the parts of the sentence: "Availability equals ...". */
  calculationEquals: string;
  /** Before a result marked "≈" in the sentence. */
  calculationApproximately: string;
  /** Beside a result marked "≈": why the rounded operands do not give it. */
  calculationApproximateNote: string;
  /** How a percentage is read out: "91.6 percent". */
  calculationPercent: string;
  /** Why a quantity has no number - the label is the given at the root of it,
      or the divisor that is zero. */
  calculationMissing: (label: string) => string;
  /** The same for several: every missing given, as a list. */
  calculationMissingAll: (labels: readonly string[]) => string;
  calculationDivisionByZero: (label: string) => string;
  /** The target beside the result, with the target's number and unit. */
  calculationAboveTarget: (target: string) => string;
  calculationBelowTarget: (target: string) => string;
  calculationOnTarget: (target: string) => string;
  /** The quiet marker on a folded quantity whose derivation holds a worse
      verdict than its own; the verdict word comes from `verdict*`. */
  calculationWorstInside: (verdict: string) => string;
  /** Where a given number came from. */
  calculationSource: (source: string) => string;
  /** The disclosure button of a derivation, named after the quantity. */
  calculationShowDerivation: (label: string) => string;
  calculationHideDerivation: (label: string) => string;
  /** On a folded line whose operator has more operands than are written out
      beneath it (ADR-0028): how many there are. */
  calculationOperandCount: (count: number, formatted?: string) => string;
  /** On the line of a sum with no operands, where its formula would stand
      (ADR-0049). */
  calculationNoOperands: string;

  /* -------- @umriss-ui/alarms -------------------------------------- */
  /* The alarm package's entries stand here for the table's reason: one provider
     switches every package with one value. */
  alarmList: string;
  alarmNone: string;
  /** Empty, but the line is down - that is something other than quiet. */
  alarmNoneDisconnected: string;
  /** The list under a filter: its figure is then that of the whole list, its
      empty text names the filter, the view of hidden alarms apart. */
  alarmActiveBehindFilter: (count: number, formatted?: string) => string;
  alarmNoneHidden: string;
  alarmNoneFiltered: string;
  /** "Acknowledge" with nothing unacknowledged among the rows in view: the
      title, and how many there are further along the list. */
  alarmNoneInView: string;
  alarmNoneInViewHint: (count: number, formatted?: string) => string;
  alarmAcknowledge: string;
  /** Bulk acknowledgement; the number stands in the text on purpose. */
  alarmAcknowledgeMany: (count: number, formatted?: string) => string;
  /** The question of the acknowledge-all dialog: what the list sees (umriss's own rule - the rows in its visible area) or what is selected, and its two buttons. */
  alarmAcknowledgeInView: (count: number, formatted?: string) => string;
  alarmAcknowledgeSelected: (count: number, formatted?: string) => string;
  alarmAcknowledgeConfirm: string;
  alarmAcknowledgeCancel: string;
  /** The alarm list's snooze menu, beside "Acknowledge": the word on its
      button, and the sentence with the number of alarms it acts on. */
  alarmSnooze: string;
  alarmSnoozeMany: (count: number, formatted?: string) => string;
  /** The labels in the panel that opens with `snoozeReason`: the duration to
      choose and the reason to give. The panel's own button is `alarmSnooze`. */
  alarmSnoozeDuration: string;
  alarmSnoozeReason: string;
  /** The free-text field beside the application's reasons: a reason not on the list. */
  alarmSnoozeOtherReason: string;
  /** Ends the snooze of the ticked alarms before its time. */
  alarmUnsnooze: string;
  alarmUnsnoozeMany: (count: number, formatted?: string) => string;
  alarmPriorityCritical: string;
  alarmPriorityHigh: string;
  alarmPriorityMedium: string;
  alarmPriorityLow: string;
  /** The name of a priority mark: its number, 1 for the most urgent, and its word. */
  alarmPriorityName: (level: number, word: string) => string;
  /** The four lifecycle states, written out. */
  alarmLifecycleActiveUnacknowledged: string;
  alarmLifecycleActiveAcknowledged: string;
  alarmLifecycleResolvedUnacknowledged: string;
  alarmLifecycleResolvedAcknowledged: string;
  /** "Alarm flood: 40 in 10 min" - a flood is marked, never
      suppressed. */
  alarmFloodHint: (count: number, minutes: number, formatted?: { count: string; minutes: string }) => string;
  /** The badge on the first alarm of a group or trip (ISA-18.2 first-out), and the badge on the first alarm of a flood - umriss's own mark, worded apart. */
  alarmFirstOut: string;
  alarmFirstInFlood: string;
  /** "40×" on a chattering alarm type. */
  alarmChatterHint: (count: number, formatted?: string) => string;
  /** The text of the live region: the number of active unacknowledged alarms. */
  alarmActiveUnacknowledged: (count: number, formatted?: string) => string;
  /** The banner's name as a landmark, its sentence for no unacknowledged alarm and for a lost source, the "n more" after the worst alarm, the button that opens the list, and the text of its alert: the new alarm's priority and label. */
  alarmBanner: string;
  alarmBannerNone: string;
  alarmBannerDisconnected: string;
  alarmBannerMore: (count: number, formatted?: string) => string;
  alarmBannerOpen: string;
  alarmBannerAlert: (priority: string, label: string) => string;
  alarmColumnAlarm: string;
  alarmColumnLifecycleState: string;
  alarmColumnPriority: string;
  alarmColumnRaised: string;
  alarmColumnDuration: string;
  alarmColumnFrequency: string;
  /** The two columns of the alarm model the list does not show, but which do
      land in the column menu and the CSV header (`alarmColumns`). */
  alarmColumnAcknowledgement: string;
  alarmColumnAge: string;
  /** The availability of an alarm (ISA-18.2's special states), written out.
      A snooze names its end and who snoozed it - a snooze is tracked, not
      anonymous; the time comes from the formats. The reason, when the snooze
      has one, comes last and is optional: a wording of two parameters fits. */
  alarmAvailabilitySnoozed: (until: string, by: string, reason?: string) => string;
  /** A snooze as one word - the alarm list's badge; the sentence above stands
      in its tooltip and in what is spoken. */
  alarmAvailabilitySnoozedShort: string;
  /** The shelve badge of an alarm still in alarm: the word and its return time. */
  alarmAvailabilitySnoozedUntil: (until: string) => string;
  alarmAvailabilitySuppressed: string;
  alarmAvailabilityDisabled: string;
  /** "Hidden: 3" - the count of the view of snoozed, suppressed and disabled
      alarms, and its name where the list offers the view as a switch. */
  alarmHidden: (count: number, formatted?: string) => string;
  /** The availability column of the alarm model: the column menu and the CSV
      header, like the two above. */
  alarmColumnAvailability: string;
}

/** The instance shipped by default. English; German is `GERMAN_WORDING` in
    `@umriss-ui/core/wording/de` (ADR-0019). */
export const DEFAULT_WORDING: Wording = {
  clearInput: "Clear input",
  clearSelection: "Clear selection",
  decreaseValue: "Decrease value",
  increaseValue: "Increase value",

  comboboxPlaceholder: "Search or select",
  noMatches: "No matches",
  noOptions: "No options",
  multiSelectPlaceholder: "Select",
  multiSelectSearchPlaceholder: "Search",
  searchOptions: "Search options",
  options: "Options",
  optionScope: "View",
  optionScopeAll: "View all",
  optionScopeSelected: (count, formatted) => `Selected (${formatted ?? count})`,
  selectAll: "All",
  selectNone: "None",
  invertSelection: "Invert",
  nothingSelected: "Nothing selected",
  removeSelectedValue: (label) => `Remove ${label}`,
  manageMoreSelected: (count, formatted) => `Manage all ${formatted ?? count} selected`,
  multiSelectSummary: (selected, total, formatted) => `${formatted?.selected ?? selected} / ${formatted?.total ?? total}`,
  optionCount: (count, formatted) => (count === 1 ? "1 option" : `${formatted ?? count} options`),
  optionActive: (label, { selected, disabled, group }) =>
    [label, group, selected && "selected", disabled && "unavailable"].filter(Boolean).join(", "),
  optionAdded: (label) => `${label} added`,
  createOption: (text) => `Add “${text}”`,
  optionRemoved: (label) => `${label} removed`,
  selectionCount: (count, formatted) => `${formatted ?? count} selected`,

  palettePlaceholder: "Search…",
  paletteField: "Search",
  palettePanel: "Command palette",
  paletteList: "Results",
  paletteNoFinds: "Nothing found",
  paletteFindCount: (count, formatted) => (count === 1 ? "1 result" : `${formatted ?? count} results`),
  paletteMoreFinds: (count, formatted) => (count === 1 ? "1 more result" : `${formatted ?? count} more results`),
  paletteHintMove: "select",
  paletteHintChoose: "open",
  paletteHintClose: "close",
  paletteKeyEsc: "Esc",

  datePlaceholder: "Select date",
  datePanel: "Select date",
  dateClear: "Clear date",
  typeDate: "Type a date",
  notATime: "Not a time",
  requiredHint: "Required",
  notAColor: "Not a colour",
  notADate: "Not a valid date",
  dateOutOfRange: (min, max) =>
    min && max ? `Must be between ${min} and ${max}` : min ? `Must be ${min} or later` : `Must be ${max} or earlier`,
  dateTimePlaceholder: "Select date and time",
  dateTimePanel: "Select date and time",
  dateTimeClear: "Clear date and time",
  dateRangePlaceholder: "Select date range",
  dateRangePanel: "Select date range",
  dateRangeClear: "Clear date range",
  dateTimeRangePanel: "Select date and time range",
  dateTimeRangeClear: "Clear date and time range",

  colorPlaceholder: "Select colour",
  colorTrigger: (hex) => (hex ? `Colour ${hex}` : "Colour: none"),
  colorPanel: "Select colour",
  colorHex: "Hex",
  colorBefore: "Before",
  colorAfter: "After",
  colorNone: "None",
  colorBeforeAfter: (before, after) => `Before ${before}, after ${after}`,
  colorDone: "Done",
  colorSwatches: "Swatches",
  colorSurfaceLight: "Light",
  colorSurfaceDark: "Dark",
  colorPass: "Enough contrast",
  colorFail: "Too little contrast",
  colorRed: "Red",
  colorGreen: "Green",
  colorBlue: "Blue",
  colorEyedropper: "Pick a colour from the screen",
  colorSquare: "Saturation and brightness",
  colorSquareRole: "two-axis colour area",
  colorSquareValue: (saturation, brightness) => `Saturation ${saturation}%, brightness ${brightness}%`,
  colorHue: "Hue",
  colorHueValue: (degrees) => `${degrees} degrees`,
  previousMonth: "Previous month",
  nextMonth: "Next month",
  monthSelect: "Month",
  yearSelect: "Year",
  quickSelect: "Quick select",
  today: "Today",
  now: "Now",
  clear: "Clear",
  apply: "Apply",
  allDay: "All day",
  timeOfDay: "Time",
  hour: "Hour",
  minute: "Minute",
  second: "Second",
  sideFrom: "From",
  sideTo: "To",
  rangeSliderFrom: "Lower value",
  rangeSliderTo: "Upper value",
  startHour: "Start hour",
  startMinute: "Start minute",
  startSecond: "Start second",
  endHour: "End hour",
  endMinute: "End minute",
  endSecond: "End second",
  timeFieldIncrease: (field) => `Increase ${field.toLowerCase()}`,
  timeFieldDecrease: (field) => `Decrease ${field.toLowerCase()}`,
  pickerPicked: (value) => `Selected ${value}`,
  chooseStartDate: "Select start date",
  chooseEndDate: "Select end date (it may lie before the start)",
  days: (count, formatted) => `${formatted ?? count} ${count === 1 ? "day" : "days"}`,
  daysSelected: (count, formatted) => `${formatted ?? count} ${count === 1 ? "day" : "days"} selected`,
  /* A thin space around the middle dot (U+2009), as in the rest of the
     library: the separator should touch the two halves without pushing them
     together. */
  rangePreview: (from, to, count, formatted) =>
    `${from} – ${to} · ${formatted ?? count} ${count === 1 ? "day" : "days"}`,
  daysAllDay: (count, formatted) => `${formatted ?? count} ${count === 1 ? "day" : "days"} (all day)`,
  duration: (parts) => `Duration: ${parts.join(" ")}`,
  hoursShort: (count, formatted) => `${formatted ?? count} ${count === 1 ? "hr" : "hrs"}`,
  minutesShort: (count, formatted) => `${formatted ?? count} min`,
  timeMissingHint: (timeOfDay) =>
    `This time does not exist on this day (start of daylight saving time). ${timeOfDay} is used instead.`,
  timeMissingHintSide: (side, timeOfDay) =>
    `${side}: This time does not exist on this day (start of daylight saving time). ${timeOfDay} is used instead.`,
  timeAmbiguousHint: "This time occurs twice on this day (end of daylight saving time):",
  timeAmbiguousHintSide: (side) =>
    `${side}: This time occurs twice on this day (end of daylight saving time):`,
  timeEarlier: (offset) => `Earlier (${offset})`,
  timeLater: (offset) => `Later (${offset})`,
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  presets: {
    today: "Today",
    yesterday: "Yesterday",
    last7Days: "Last 7 days",
    last30Days: "Last 30 days",
    thisMonth: "This month",
    previousMonth: "Previous month",
    thisQuarter: "This quarter",
    thisYear: "This year",
  },

  pagination: "Pagination",
  rows: "Rows",
  rowsPerPage: "Rows per page",
  fit: "Fit",
  pageOfPages: (page, total, formatted) => `Page ${formatted?.page ?? page} of ${formatted?.total ?? total}`,
  pageRange: (from, to, total, formatted) => `${formatted?.from ?? from}–${formatted?.to ?? to} of ${formatted?.total ?? total}`,
  firstPage: "First page",
  previousPage: "Previous page",
  nextPage: "Next page",
  lastPage: "Last page",
  filterReset: "Reset",
  filterDone: "Done",

  columns: "Columns",
  arrangeColumns: "Show, hide and arrange columns",
  fitAllColumns: "Fit all columns",
  columnForward: (column) => `Move ${column} forward`,
  columnBackward: (column) => `Move ${column} backward`,
  pinColumnToStart: (column) => `Pin ${column} to start`,
  pinColumnToEnd: (column) => `Pin ${column} to end`,
  unpinColumn: (column) => `Unpin ${column}`,
  columnMoved: (column, from, to, of, formatted) => `${column}: moved from place ${formatted?.from ?? from} to place ${formatted?.to ?? to} of ${formatted?.of ?? of}`,
  columnHidden: (column) => `${column} hidden`,
  columnShown: (column) => `${column} shown`,
  columnPinnedToStart: (column) => `${column} pinned at the start`,
  columnPinnedToEnd: (column) => `${column} pinned at the end`,
  columnUnpinned: (column) => `${column} no longer pinned`,
  columnForwardHint: "Move forward",
  columnBackwardHint: "Move backward",
  pinToStartHint: "Pin to start",
  pinToEndHint: "Pin to end",
  unpinHint: "Unpin",
  exportLabel: "Export",
  exportPageLabel: "Export page",
  exporting: "Preparing the export",
  exportFailed: "The export failed",
  exportTooManyRows: "Too many rows for one Excel sheet (at most 1,048,576)",
  exportTooManyColumns: "Too many columns for one Excel sheet (at most 16,384)",
  exportFileName: "table.csv",
  exportSheetName: "Table",
  tableSearchPlaceholder: "Search…",
  tableSearchLabel: "Search table",
  filterColumn: (column) => `Filter ${column}`,
  filterColumnActive: (column) => `Filter ${column}, active`,
  filterHint: "Filter",
  selectRow: (row) => `Select ${row}`,
  tableSelectedCount: (count, formatted) => `${formatted ?? count} selected`,
  sortedAscending: (column) => `Sorted by ${column}, ascending`,
  sortedDescending: (column) => `Sorted by ${column}, descending`,
  sortRemoved: (column) => `Sort by ${column} removed`,
  groupFolded: (name) => `${name} folded`,
  groupOpened: (name) => `${name} unfolded`,
  exportDone: "Export done",
  filterTerm: (index) => `Term ${index}`,
  selectAllRows: "Select all",
  selectAllOnPage: "Select all on this page",
  expandRowNamed: (row) => `Expand ${row}`,
  collapseRowNamed: (row) => `Collapse ${row}`,
  rowActions: "Actions",
  rowAction: (action, row) => `${action}: ${row}`,
  rowActionsMenu: (row) => `Actions: ${row}`,
  editCell: (column, row) => `Edit ${column}: ${row}`,
  newRow: "New row",
  saveRow: "Save",
  discardRow: "Discard",
  deleteRow: "Delete",
  deleteRowAsk: "Delete?",
  keepRow: "Keep",
  saveOrDiscardFirst: "Save or discard this row first",
  cellAbsentValue: "No value",
  blankValue: "Blank",
  booleanYes: "Yes",
  booleanNo: "No",
  footerSum: "Sum",
  footerAverage: "Average",
  footerMinimum: "Minimum",
  footerMaximum: "Maximum",
  footerRange: "Range",
  footerCount: "Count",
  footerDistinct: "Distinct values",
  footerAggregate: "Calculated",
  grouping: "Grouping",
  groupBy: (label) => `Group by ${label}`,
  groupedBy: "Grouped by",
  removeGrouping: "Remove grouping",
  removeGroupingLevel: (label) => `Stop grouping by ${label}`,
  foldAll: "Fold all",
  unfoldAll: "Unfold all",
  groupNoValue: "No value",
  groupContinued: "continued",
  foldGroup: (name, count) => `Fold ${name}, ${count}`,
  unfoldGroup: (name, count) => `Unfold ${name}, ${count}`,
  foldBranch: (row) => `Fold rows under ${row}`,
  unfoldBranch: (row) => `Unfold rows under ${row}`,
  branchLoading: (row) => `Loading rows under ${row}`,
  branchLoaded: (row) => `Rows under ${row} loaded`,
  levelColumn: "Level",
  pathRow: "on the path to a match",
  footerTopLevel: "Top level only",
  footerOfMatches: "All matches",
  selectGroup: (name) => `Select ${name}`,
  calendarWeek: (week, year) => `Week ${week}, ${year}`,
  entries: (count, formatted) => (count === 1 ? "1 entry" : `${formatted} entries`),
  selectedCount: (_count, formatted) => `${formatted} selected`,
  ofSelected: (count, total) => `${count} of ${total}`,
  selectedOnPage: (count, formatted) => (count === 1 ? "The one row on this page is selected." : `All ${formatted} rows on this page are selected.`),
  selectAllMatching: (_count, formatted) => `Select all ${formatted} that match`,
  allMatchingSelected: (_count, formatted) => `All ${formatted} that match are selected.`,
  copiedRows: (count, formatted) => (count === 1 ? "1 row copied" : `${formatted} rows copied`),
  copiedCell: "Cell copied",
  copyFailed: "Could not copy",
  noEntries: "No entries",
  nothingMatchesFilters: "Nothing matches the search and filters",

  treeSearchPlaceholder: "Search the tree…",
  treeNoMatches: "Nothing matches the search",
  conditions: "Active filters",
  removeConditionNamed: (label, value) => `Remove ${label}: ${value}`,
  editConditionNamed: (label, value) => `Edit ${label}: ${value}`,
  moreValues: (_count, formatted) => `+${formatted}`,
  filterFrom: "From",
  filterTo: "To",
  rangeFromTo: (from, to) => `${from}–${to}`,
  rangeFrom: (from) => `from ${from}`,
  rangeTo: (to) => `to ${to}`,
  rangeInvalid: "“From” lies after “To”.",
  textContains: "contains",
  textNotContains: "does not contain",
  textStartsWith: "starts with",
  textEndsWith: "ends with",
  textEquals: "equals",
  textIsEmpty: "is empty",
  textAnd: "and",
  textOr: "or",
  filterOperator: "Operator",
  filterValue: "Value",
  filterJoin: "Combine with",
  textTerm: (operator, value) => `${operator} “${value}”`,
  resetAll: "Reset",
  tryAgain: "Try again",
  filteredOfTotal: (matches, total, count) => `${matches} of ${total} ${count === 1 ? "entry" : "entries"}`,

  verdictOk: "OK",
  verdictWarning: "Warning limit breached",
  verdictAlarm: "Alarm limit breached",
  verdictUnknown: "No value",
  statAbsentValue: "—",
  target: "Target",
  deviationAbove: (amount) => `${amount} above target`,
  deviationBelow: (amount) => `${amount} below target`,
  deviationOnTarget: "On target",
  freshnessFresh: "Fresh",
  freshnessStale: "Stale",
  freshnessDisconnected: "No connection",
  qualityUncertain: "Uncertain quality",
  qualityBad: "Bad quality",
  asOfAgo: (duration) => `As of ${duration}`,

  close: "Close",
  closeToast: "Close message",
  toastDeckCount: (count, formatted) => `1 / ${formatted ?? count}, show all messages`,
  toastShortcutHint: "Alt+T: jump to the messages",
  toastRegion: "Messages (Alt+T)",
  confirm: "Confirm",
  cancel: "Cancel",
  loading: "Loading",
  fillLevel: "Fill level",
  progress: "Progress",
  breadcrumb: "Breadcrumb",
  breadcrumbFolded: "Show the levels in between",
  splitter: "Resize the panes",
  stepDone: "Done",
  stepUpcoming: "Upcoming",
  stepFailed: "Failed",
  chooseFile: "Choose a file",
  chooseFiles: "Choose files",
  dropFile: "or drop it here",
  dropFiles: "or drop them here",
  removeFile: (name) => `Remove ${name}`,
  fileNotAccepted: (name) => `${name}: this file type is not accepted`,
  numberRefused: "Only a number can be entered here",
  show: "Show",
  hide: "Hide",
  moreActions: "More actions",
  remove: "Remove",
  removeTag: (label) => `Remove ${label}`,
  scheduleOverlap: "Overlap",
  scheduleViolatedDependency: "Violated dependency",
  scheduleGhostTimes: (from, to) => `${from}–${to}`,
  scheduleLeadIn: "Lead-in",
  scheduleLeadOut: "Lead-out",
  scheduleDependency: "Dependency",
  scheduleRoute: (from, to) => `${from} → ${to}`,
  scheduleOverlapWith: (other) => `Overlap with ${other}`,
  scheduleViolatedBy: (amount) => `Violated dependency, ${amount} short`,
  scheduleLaneRefused: "Not this lane",
  scheduleBlockedTime: "Blocked time",
  scheduleInBlockedTime: (label) => (label === undefined ? "In blocked time" : `In blocked time (${label})`),
  scheduleMilestone: (name) => `Milestone: ${name}`,
  scheduleFoldGroup: "Fold group",
  scheduleUnfoldGroup: "Unfold group",
  scheduleLaneCount: (count, formatted) => (count === 1 ? "1 lane" : `${formatted ?? count} lanes`),
  scheduleRoleDescription: "schedule",
  schedulePlotName: (label) => `${label}, plot`,
  scheduleSummary: ({ lanes, subtasks, from, to, overlaps, violated, blocked, milestones, blockedTimes }, formatted) =>
    `${lanes === 1 ? "1 lane" : `${formatted?.lanes ?? lanes} lanes`}, ${subtasks === 1 ? "1 subtask" : `${formatted?.subtasks ?? subtasks} subtasks`} in view from ${from} to ${to}. ` +
    `${overlaps === 1 ? "1 overlap" : `${formatted?.overlaps ?? overlaps} overlaps`}, ${violated === 1 ? "1 violated dependency" : `${formatted?.violated ?? violated} violated dependencies`}` +
    (blocked === 0 ? "." : `, ${blocked === 1 ? "1 subtask" : `${formatted?.blocked ?? blocked} subtasks`} in blocked time.`) +
    (milestones === 0 ? "" : ` ${milestones === 1 ? "1 milestone" : `${formatted?.milestones ?? milestones} milestones`}.`) +
    (blockedTimes === 0 ? "" : ` ${blockedTimes === 1 ? "1 blocked time" : `${formatted?.blockedTimes ?? blockedTimes} blocked times`}.`),
  scheduleNow: (at) => `Now: ${at}.`,
  scheduleVisibleRange: (from, to) => `From ${from} to ${to}.`,
  scheduleKeyHelp:
    "Left and right arrows move along the lane, up and down change the lane, Home and End go to its first and last subtask, Page Up and Page Down jump a tenth of the view, and scroll the lanes by a page where there is nothing further to jump to. Plus zooms in, minus zooms out, zero shows the whole plan. Right bracket or T follows a dependency to the successor, left bracket or Shift+T back to the predecessor. Space or Enter selects, and clears the selected subtask. Alt with left or right proposes a move, Alt and Shift a new end, Alt with up or down another lane, Alt with I a longer lead-in, Alt with O a longer lead-out, and with Shift a shorter one. Escape clears the selection, pressed again it leaves the subtask.",
  scheduleKeyHelpReadOnly:
    "Left and right arrows move along the lane, up and down change the lane, Home and End go to its first and last subtask, Page Up and Page Down jump a tenth of the view, and scroll the lanes by a page where there is nothing further to jump to. Plus zooms in, minus zooms out, zero shows the whole plan. Right bracket or T follows a dependency to the successor, left bracket or Shift+T back to the predecessor. Space or Enter selects, and clears the selected subtask. Escape clears the selection, pressed again it leaves the subtask.",
  scheduleSelected: "selected",
  scheduleNotSelected: "not selected",
  scheduleDragGone: "Drag ended: the subtask is no longer in the plan.",
  scheduleShowData: "Show data",
  scheduleHideData: "Hide data",
  scheduleTableCaption: (from, to, milestones, blockedTimes) =>
    `${milestones && blockedTimes ? "Subtasks, milestones and blocked times" : milestones ? "Subtasks and milestones" : blockedTimes ? "Subtasks and blocked times" : "Subtasks"} from ${from} to ${to}.`,
  scheduleColumnGroup: "Group",
  scheduleColumnLane: "Lane",
  scheduleColumnTask: "Task",
  scheduleColumnSubtask: "Subtask",
  scheduleColumnFrom: "From",
  scheduleColumnTo: "To",
  scheduleColumnDuration: "Duration",
  scheduleColumnFollows: "Follows",
  scheduleColumnState: "State",
  scheduleColumnFindings: "Findings",
  scheduleNothingInView: "Nothing in view",
  scheduleProvisional: "provisional",
  scheduleFixed: "fixed",
  scheduleMuted: "for information only",
  scheduleOpenEnd: "open end",
  scheduleProgress: (percent) => `${percent}% done`,
  scheduleOpenStart: "no start",
  scheduleMore: (count, formatted) => `+${formatted ?? count} more`,
  scheduleEmpty: "No data",
  dashboardEdit: "Edit",
  dashboardEditing: "Editing the dashboard",
  dashboardCancel: "Cancel",
  dashboardDone: "Done",
  dashboardUndo: "Undo",
  dashboardRedo: "Redo",
  dashboardReset: "Reset",
  dashboardMenu: (title) => `Actions for ${title}`,
  dashboardPlace: (place, of, formatted) => `Place ${formatted?.place ?? place} of ${formatted?.of ?? of}`,
  dashboardHead: (title, place, of, formatted) => `${title}, place ${formatted?.place ?? place} of ${formatted?.of ?? of}`,
  dashboardHeadHint: "Left and right arrows move it one place, up and down one row",
  dashboardHeadLocked: (title, place, of, formatted) => `${title}, place ${formatted?.place ?? place} of ${formatted?.of ?? of}, locked`,
  dashboardLocked: "Locked",
  dashboardLockedLine: "Locked: keeps its size and options",
  dashboardMoveStart: "Move to start",
  dashboardMoveEarlier: "Move earlier",
  dashboardMoveLater: "Move later",
  dashboardMoveEnd: "Move to end",
  dashboardRemove: "Remove",
  dashboardSizes: { small: "Small", medium: "Medium", wide: "Wide", tall: "Tall", large: "Large", full: "Full width" },
  dashboardSizeEntry: (size, share) => `${size}${share ? `, ${share} of the width` : ""}`,
  dashboardHeadingLabel: "Heading",
  dashboardHeadingSentence: "A title across the full width.",
  dashboardHeadingText: "New section",
  dashboardHeadingField: "Text",
  dashboardLeft: "Editing ended",
  dashboardMoved: (title, from, to, of, formatted) => `${title}: moved from place ${formatted?.from ?? from} to place ${formatted?.to ?? to} of ${formatted?.of ?? of}`,
  dashboardDragCancelled: (title) => `${title}: move cancelled`,
  dashboardResized: (title, size) => `${title}: size ${size}`,
  dashboardRemoved: (title) => `${title} removed. “Undo” brings it back.`,
  dashboardKept: "Changes kept",
  dashboardCancelled: "Changes discarded",
  dashboardAddWidget: "Add widget",
  dashboardCatalogue: "Add a widget",
  dashboardCatalogueSentence: "Each widget is added at the end.",
  dashboardAdd: "Add",
  dashboardAddType: (label) => `Add ${label}`,
  dashboardFootprint: (columns, rows) => `${columns} of 12 columns, ${rows === 1 ? "1 row" : `${rows} rows`}`,
  dashboardAdded: (title, place, of, formatted) => `${title} added, place ${formatted?.place ?? place} of ${formatted?.of ?? of}`,
  dashboardOptions: "Options",
  dashboardOptionsChanged: (title) => `${title}: options changed`,
  dashboardEmpty: "This dashboard is empty.",
  dashboardEmptyEditing: "This dashboard is empty. Choose “Add widget” to begin.",
  dashboardFailed: "This widget cannot show anything.",
  dashboardUndone: "Undone",
  dashboardRedone: "Redone",
  dashboardResetDone: "Reset to the default",
  calculationSumSymbol: "+",
  calculationDifferenceSymbol: "−",
  calculationProductSymbol: "×",
  calculationQuotientSymbol: "÷",
  calculationSumWord: "plus",
  calculationDifferenceWord: "minus",
  calculationProductWord: "times",
  calculationQuotientWord: "divided by",
  calculationEquals: "equals",
  calculationApproximately: "approximately",
  calculationApproximateNote: "The rounded figures do not give this exactly; it is computed from the unrounded ones.",
  calculationPercent: "percent",
  calculationMissing: (label) => `${label} is missing`,
  calculationMissingAll: (labels) => `${new Intl.ListFormat("en-GB").format(labels)} are missing`,
  calculationDivisionByZero: (label) => `Division by zero: ${label} is 0`,
  calculationAboveTarget: (target) => `above the target of ${target}`,
  calculationBelowTarget: (target) => `below the target of ${target}`,
  calculationOnTarget: (target) => `on the target of ${target}`,
  calculationWorstInside: (verdict) => `Inside: ${verdict}`,
  calculationSource: (source) => `Source: ${source}`,
  calculationShowDerivation: (label) => `Show how ${label} is derived`,
  calculationHideDerivation: (label) => `Hide how ${label} is derived`,
  calculationOperandCount: (count, formatted) => `${formatted ?? count} operands`,
  calculationNoOperands: "no entries",

  alarmList: "Alarms",
  alarmNone: "No alarms",
  alarmNoneDisconnected: "No alarms – the connection is down",
  alarmActiveBehindFilter: (count, formatted) =>
    count === 1 ? "Filtered – 1 active unacknowledged alarm in total" : `Filtered – ${formatted ?? count} active unacknowledged alarms in total`,
  alarmNoneHidden: "No suppressed or shelved alarms",
  alarmNoneFiltered: "No alarms match the filter",
  alarmNoneInView: "No unacknowledged alarm in view",
  alarmNoneInViewHint: (count, formatted) =>
    count === 1
      ? "1 unacknowledged alarm is further up or down the list. Scroll to it, or select it."
      : `${formatted ?? count} unacknowledged alarms are further up or down the list. Scroll to them, or select them.`,
  alarmAcknowledge: "Acknowledge",
  alarmAcknowledgeMany: (count, formatted) =>
    count === 1 ? "Acknowledge 1 alarm" : `Acknowledge ${formatted ?? count} alarms`,
  alarmAcknowledgeInView: (count, formatted) =>
    count === 1 ? "Acknowledge 1 alarm in view" : `Acknowledge ${formatted ?? count} alarms in view`,
  alarmAcknowledgeSelected: (count, formatted) =>
    count === 1 ? "Acknowledge 1 selected alarm" : `Acknowledge ${formatted ?? count} selected alarms`,
  alarmAcknowledgeConfirm: "Acknowledge",
  alarmAcknowledgeCancel: "Cancel",
  alarmSnooze: "Shelve",
  alarmSnoozeMany: (count, formatted) => (count === 1 ? "Shelve 1 alarm" : `Shelve ${formatted ?? count} alarms`),
  alarmSnoozeDuration: "Duration",
  alarmSnoozeReason: "Reason",
  alarmSnoozeOtherReason: "Other reason",
  alarmUnsnooze: "Unshelve",
  alarmUnsnoozeMany: (count, formatted) => (count === 1 ? "Unshelve 1 alarm" : `Unshelve ${formatted ?? count} alarms`),
  alarmPriorityCritical: "Critical",
  alarmPriorityHigh: "High",
  alarmPriorityMedium: "Medium",
  alarmPriorityLow: "Low",
  alarmPriorityName: (level, word) => `Priority ${level}, ${word.toLowerCase()}`,
  alarmLifecycleActiveUnacknowledged: "In alarm, unacknowledged",
  alarmLifecycleActiveAcknowledged: "In alarm, acknowledged",
  alarmLifecycleResolvedUnacknowledged: "Returned, unacknowledged",
  alarmLifecycleResolvedAcknowledged: "Returned, acknowledged",
  alarmFloodHint: (count, minutes, formatted) => `Alarm flood: ${formatted?.count ?? count} in ${formatted?.minutes ?? minutes} min`,
  alarmFirstOut: "First out",
  alarmFirstInFlood: "First in flood",
  alarmChatterHint: (count, formatted) => `${formatted ?? count}×`,
  alarmActiveUnacknowledged: (count, formatted) =>
    count === 1
      ? "1 active unacknowledged alarm"
      : `${formatted ?? count} active unacknowledged alarms`,
  alarmBanner: "Alarms",
  alarmBannerNone: "No unacknowledged alarms",
  alarmBannerDisconnected: "No connection – the alarms cannot be seen",
  alarmBannerMore: (count, formatted) => `${formatted ?? count} more`,
  alarmBannerOpen: "Open list",
  alarmBannerAlert: (priority, label) => `New alarm, ${priority}: ${label}`,
  alarmColumnAlarm: "Alarm",
  alarmColumnLifecycleState: "State",
  alarmColumnPriority: "Priority",
  alarmColumnRaised: "Raised",
  alarmColumnDuration: "Duration",
  alarmColumnFrequency: "Frequency",
  alarmColumnAcknowledgement: "Acknowledgement",
  alarmColumnAge: "Age",
  alarmAvailabilitySnoozed: (until, by, reason) => `Shelved until ${until} by ${by}${reason ? `: ${reason}` : ""}`,
  alarmAvailabilitySnoozedShort: "Shelved",
  alarmAvailabilitySnoozedUntil: (until) => `Shelved until ${until}`,
  alarmAvailabilitySuppressed: "Suppressed by design",
  alarmAvailabilityDisabled: "Out of service",
  alarmHidden: (count, formatted) => `Suppressed or shelved: ${formatted ?? count}`,
  alarmColumnAvailability: "Availability",
};
