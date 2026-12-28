/* The one sheet: a bold, frozen header line of inline strings, a row per row, each cell
   typed, and a bold totals line where the export has one. Nothing here reads the table - it gets the sheet the export built. */

import type { ExportContext, ExportSheet } from "../types";
import { escapeXml, FORBIDDEN } from "./parts";

/* The same rule as `allDays` in `../model/day`, written twice on purpose: a module both entries import becomes a
   chunk that `xlsx.js` would import, and this entry must import nothing. Change both together. */
type Wall = NonNullable<ExportContext["wallClock"]>;

/* The Date's own local fields; the zone's come in as `wallClock`. */
const localWall: Wall = (d) => ({
  year: d.getFullYear(),
  month: d.getMonth(),
  day: d.getDate(),
  hours: d.getHours(),
  minutes: d.getMinutes(),
  seconds: d.getSeconds(),
});

const millis = (d: Date) => ((d.getTime() % 1000) + 1000) % 1000;

const allDays = (values: Iterable<unknown>, wall: Wall): boolean => {
  for (const v of values) {
    if (v instanceof Date && !Number.isNaN(v.getTime())) {
      const f = wall(v);
      if (f.hours + f.minutes + f.seconds + millis(v) !== 0) return false;
    }
  }
  return true;
};

const MAX_ROWS = 1048576;
const MAX_COLUMNS = 16384;
const MAX_TEXT = 32767;
/* A column without a width of its own takes one from its head and first values,
   in characters: at least about Excel's own, at most what still leaves a page. */
const [LEAST, MOST, SAMPLE] = [9, 60, 100];
const DAY = 86400000;
/* The cell formats of `styles.xml`: plain, a day, a point in time and the number format "0". Excel writes a
   whole number of twelve digits and more as 4.00638E+12 without the last, and keeps fifteen digits. */
const [PLAIN, DATE, DATE_TIME, WHOLE] = [0, 1, 2, 6];
/** The same format in bold: the head and the totals. */
const bolded = (style: number) => (style === WHOLE ? 7 : style + 3);
const LONG = 1e11;
const EPOCH = Date.UTC(1899, 11, 30);
/* Excel's calendar has a 29 February 1900 that never was; from 1900-03-01 on,
   the serial counted from 1899-12-30 is the one it shows. Before, it cannot. */
const FIRST_SERIAL = 61;

/** "A" ... "XFD" for a zero-based column. */
function letters(n: number): string {
  let s = "";
  for (n += 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** The wall-clock fields of a date as days since 1899-12-30. */
const serialOf = (d: Date, wall: Wall) => {
  const f = wall(d);
  /* `Date.UTC` reads the years 0 to 99 as 1900 to 1999; no year before 1900 has a serial. */
  if (f.year < 1900) return -Infinity;
  return (Date.UTC(f.year, f.month, f.day, f.hours, f.minutes, f.seconds, millis(d)) - EPOCH) / DAY;
};

function text(raw: string): string {
  let s = raw.replace(FORBIDDEN, "");
  if (s.length > MAX_TEXT) {
    s = s.slice(0, MAX_TEXT);
    /* A cut must not leave half of a surrogate pair. */
    if (/[\uD800-\uDBFF]$/.test(s)) s = s.slice(0, -1);
  }
  /* A spreadsheet reads `_xHHHH_` as an escaped character; its underscore escaped, it stays as written. */
  return escapeXml(s.replace(/_(?=x[0-9a-fA-F]{4}_)/g, "_x005F_"));
}

/* A limit of the format: the wording says it to the reader, the message is for the console. */
const limit = (message: string, wordingKey: "exportTooManyRows" | "exportTooManyColumns") => Object.assign(new RangeError(message), { wordingKey });

const styled = (style: number) => (style === PLAIN ? "" : ` s="${style}"`);
const inline = (ref: string, s: string, style = PLAIN) => `<c r="${ref}"${styled(style)} t="inlineStr"><is><t xml:space="preserve">${text(s)}</t></is></c>`;

/** `sheet1.xml` for a sheet. Throws a `RangeError` naming the limit when the
    sheet has more rows or columns than a worksheet holds. */
export function sheetXml(sheet: ExportSheet, wall: Wall = localWall): string {
  const { columns, rows, totals } = sheet;
  if (columns.length > MAX_COLUMNS) throw limit(`A worksheet holds at most ${MAX_COLUMNS.toLocaleString("en")} columns.`, "exportTooManyColumns");
  if (rows.length + (totals ? 2 : 1) > MAX_ROWS) throw limit(`A worksheet holds at most ${MAX_ROWS.toLocaleString("en")} rows.`, "exportTooManyRows");

  /* A column of dates is a day column when its `day` says so, else when no date in it has a time - the CSV's rule. */
  const styles = columns.map((col, c) => (!col.own && (col.day ?? allDays(rows.map((row) => row[c]), wall)) ? DATE : DATE_TIME));

  /* The characters a cell shows. A date that does not fit is drawn as "#": it has the length of its format. */
  const chars = (v: unknown, c: number) =>
    v instanceof Date ? (styles[c] === DATE ? 10 : 19) : v === undefined || v === null ? 0 : Math.max(...String(v).split("\n").map((l) => l.length));
  /* Per column, the digits of its longest whole number written in full: with "0" a narrower column shows "#". */
  const digits: number[] = [];
  const cell = (v: unknown, c: number, n: number, bold: boolean) => {
    const ref = `${letters(c)}${n}`;
    const s = (style: number) => (bold ? bolded(style) : style);
    if (typeof v === "number") {
      if (!Number.isFinite(v)) return "";
      const long = Number.isInteger(v) && Math.abs(v) >= LONG;
      if (long) {
        digits[c] = Math.max(digits[c] ?? 0, String(v).length);
        /* Sixteen digits: Excel would turn the last ones into zeros. */
        if (Number.isSafeInteger(v) && Math.abs(v) >= 1e15) return inline(ref, String(v), s(PLAIN));
      }
      return `<c r="${ref}"${styled(s(long ? WHOLE : PLAIN))}><v>${v}</v></c>`;
    }
    if (typeof v === "boolean") return `<c r="${ref}"${styled(s(PLAIN))} t="b"><v>${v ? 1 : 0}</v></c>`;
    if (typeof v === "string") return inline(ref, v, s(PLAIN));
    if (v instanceof Date && !Number.isNaN(v.getTime())) {
      const serial = serialOf(v, wall);
      return serial >= FIRST_SERIAL ? `<c r="${ref}"${styled(s(styles[c]!))}><v>${serial}</v></c>` : inline(ref, v.toISOString(), s(PLAIN));
    }
    return "";
  };
  const line = (row: readonly unknown[], n: number, bold = false) => {
    let cells = "";
    /* A totals line has all its cells, empty ones too: macOS' preview drops a last line that begins after column A. */
    for (let c = 0; c < row.length; c++) cells += cell(row[c], c, n, bold) || (bold ? `<c r="${letters(c)}${n}"${styled(bolded(PLAIN))}/>` : "");
    return cells ? `<row r="${n}">${cells}</row>` : `<row r="${n}"/>`;
  };

  const head = `<row r="1">${columns.map((c, i) => inline(`${letters(i)}1`, c.label, bolded(PLAIN))).join("")}</row>`;
  const body = rows.map((row, r) => line(row, r + 2));
  if (totals) body.push(line(totals, rows.length + 2, true));

  const sample = totals ? [...rows.slice(0, SAMPLE), totals] : rows.slice(0, SAMPLE);
  const cols = columns
    .map((col, i) => {
      const given =
        col.width === undefined
          ? Math.min(MOST, Math.max(LEAST, ...[col.label.length, ...sample.map((row) => chars(row[i], i))].map((n) => n + 1)))
          : col.width / 7 + 1;
      const width = digits[i] === undefined ? given : Math.max(given, digits[i] + 2);
      return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`;
    })
    .join("");

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    /* The head stays while the rows scroll. */
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>` +
    `<selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>` +
    (cols ? `<cols>${cols}</cols>` : "") +
    `<sheetData>${head}${body.join("")}</sheetData></worksheet>`
  );
}
