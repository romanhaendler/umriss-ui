/* The German register, as freight behind `@umriss-ui/charts/wording/de`
   (ADR-0031): an application that never imports it never bundles it. */

import type { ChartsWording } from "./index";

/** The German instance, for a chart's `wording`. Complete, because it is
    typed `ChartsWording`. */
export const GERMAN_CHARTS_WORDING: ChartsWording = {
  locale: "de-DE",
  roleDescription: "Diagramm",
  empty: "Keine Daten",
  seriesWithoutName: (n) => `Serie ${n}`,
  seriesList: (names, formatted) => `${names.length === 1 ? "1 Serie" : `${formatted ?? names.length} Serien`}: ${names.join(", ")}.`,
  visibleRange: (from, to) => `Von ${from} bis ${to}.`,
  seriesExtent: (name, min, max) => `${name} von ${min} bis ${max}.`,
  limitList: (limits) => `Grenzen: ${limits.map((l) => `${l.name} ${l.value}`).join(", ")}.`,
  readout: (x, rows) => [`${x}.`, ...rows.map((r) => `${r.name} ${r.value}${r.x === "" ? "" : ` bei ${r.x}`}.`)].join(" "),
  stackTotal: "Summe",
  moreRows: (count, formatted) => `+${formatted ?? count} weitere`,
  verdictOk: "In Ordnung",
  verdictWarning: "Warnung",
  verdictAlarm: "Alarm",
  percent: (value) => `${value} %`,
  walkHelp:
    "Pfeil links und rechts gehen durch die Werte, Pfeil hoch und runter wechseln die Serie, Pos1 und Ende springen zum ersten und letzten Wert, Escape hebt die Markierung auf.",
  walkHelpRows:
    "Pfeil runter und hoch gehen durch die Werte, Pfeil links und rechts wechseln die Serie, Pos1 und Ende springen zum ersten und letzten Wert, Escape hebt die Markierung auf.",
  selectHelp: "Enter wählt den Punkt.",
  rangeStarted: (from) => `Bereich ab ${from} begonnen.`,
  rangeMade: (from, to) => `Bereich von ${from} bis ${to}.`,
  rangeHelp: "Leertaste setzt Anfang und Ende eines Bereichs, Escape bricht ab.",
  zoomHelp: "Plus und Minus zoomen, Umschalt mit Pfeil links oder rechts verschiebt, 0 zeigt wieder alles.",
  legendHelp: "In der Legende blendet Enter eine Serie aus oder ein, Umschalt+Enter zeigt nur sie.",
  allShown: "Sonst wäre nichts mehr zu sehen, darum werden alle Serien gezeigt.",
  showAll: "Alles anzeigen",
  showData: "Daten anzeigen",
  hideData: "Daten ausblenden",
  positionColumn: "Position",
  rowColumn: "Zeile",
  tableCaption: (from, to) => `Zeilen von ${from} bis ${to}.`,
  upperWhisker: "Oberer Whisker",
  upperQuartile: "Oberes Quartil",
  median: "Median",
  lowerQuartile: "Unteres Quartil",
  lowerWhisker: "Unterer Whisker",
  violations: "Außerhalb der Grenzen",
  outliers: "Ausreißer",
  mean: "Mittelwert",
  // As "Whisker": the term of the trade, not "Kerbe" (CONTEXT.md: Notch).
  notch: "Notch",
  count: "n",
  outlierList: (values, more, formatted) =>
    `${formatted?.total ?? values.length + more}: ${values.join(", ")}${more > 0 ? ` und ${formatted?.more ?? more} weitere` : ""}`,
  levelRange: (from, to) => `von ${from} bis ${to}`,
  downsampled: (readings) =>
    `Ausgedünnt aus ${readings.toLocaleString("de-DE")} Messwerten: erster, kleinster, größter und letzter Wert je Abschnitt.`,
};
