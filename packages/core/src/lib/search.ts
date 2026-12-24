/* The command palette's matcher: what fits a query, how well, and in which
   places. Pure functions, no React, no DOM - the same pattern as `options.ts`
   beside it.

   It matches as a subsequence, not as a substring: `dtp` finds
   `DateTimePicker`. That is the whole reason this module exists. A substring
   can be checked with `includes` in one line, but it demands that a person
   type the name the way it is written - and that is exactly what one does not
   know while searching.

   The formula below (bonuses, costs) is an INTERNAL decision. What is public
   is the order it produces, and that order is written out by name in
   tests-unit/search.test.ts. Whoever touches the numbers changes no promise -
   whoever changes the order does. */

/** A half-open run of characters in a candidate's name. */
export interface MatchSpan {
  /** Index into `name`, inclusive. */
  from: number;
  /** Index into `name`, exclusive. */
  to: number;
}

/** A candidate that matched the query - with its rank and its match spans. */
export interface Find<K> {
  candidate: K;
  rank: number;
  /** Empty for a group-only find: there is then nothing to mark in the name,
      and marking something would be a lie. */
  finds: readonly MatchSpan[];
}

/** What the matcher needs from a candidate. Everything else belongs to the caller. */
export interface Candidate {
  name: string;
  /** Searched as well, so that "struktur" finds what lies under the heading. */
  group?: string;
  /**
   * Added to the rank last. With it an application can express frequency or
   * recency; the library keeps no memory of its own.
   */
  weight?: number;
  /**
   * Searched last, and only for a query of `KEYWORD_MINIMUM` characters or
   * more: words the reader may type that neither the name nor the group
   * carries, such as a synonym from another library.
   */
  keywords?: readonly string[];
}

/* ------------------------------------------------------------------ */
/* The formula                                                        */
/* ------------------------------------------------------------------ */

/** A character sitting at the start of a word. The strongest of the three
    bonuses: it is what makes abbreviations like `dtp` meaningful at all. */
const BOUNDARY_BONUS = 10;

/** A character immediately after the previous one. Closer together is better. */
const RUN_BONUS = 8;

/** Cost per character the query did not hit. They are the reason the shorter
    name comes first when two names begin alike - e.g. `Table` before
    `TableFilterStrip`.

    Why half a point and not a whole one: the cost is meant to decide between
    names of EQUAL quality, not to overtake a real difference in quality. With
    1 it would do exactly that: `dtp` would put "DateRangePicker"
    (two word starts, 15 characters) ahead of "DatePicker and DateTimePicker"
    (three word starts, 29 characters), because fourteen characters of length
    outweighed a whole word start. A name the query hits on every word start is
    the better answer, even when it is longer. The test for it names exactly
    this case. */
const COST_PER_CHARACTER = 0.5;

/** The shortest query that searches the keywords. Below it a substring of
    sixty words of prose matches almost anything, and the keyword finds would
    bury the list under candidates the reader did not mean. */
const KEYWORD_MINIMUM = 3;

const IS_WORD_CHARACTER = /[\p{L}\p{N}]/u;

const isUpper = (character: string): boolean =>
  character !== character.toLowerCase() && character === character.toUpperCase();

const isLower = (character: string): boolean =>
  character !== character.toUpperCase() && character === character.toLowerCase();

/**
 * Is there a word start at this place? Three cases: the beginning of the name,
 * the place after a separator, and the change from lower case to upper case.
 * The third is the one that splits `DateTimePicker` into `Date`, `Time` and
 * `Picker` without a space standing anywhere.
 */
function isWordStart(name: string, position: number): boolean {
  if (position === 0) return true;
  const before = name[position - 1]!;
  const here = name[position]!;
  if (!IS_WORD_CHARACTER.test(before)) return true;
  return isLower(before) && isUpper(here);
}

/* ------------------------------------------------------------------ */
/* One name against one query                                          */
/* ------------------------------------------------------------------ */

/** The result for a single name - without the candidate carrying it. */
export interface NameFind {
  rank: number;
  finds: readonly MatchSpan[];
}

/**
 * Searches for the query in a name and returns rank and match spans.
 * `null` when not every character of the query occurs in the name in order -
 * and `null` for an empty query too: an empty field is not a query that
 * matches everything, but one that matches nothing.
 *
 * It is computed exhaustively, not greedily. The obvious loop, which pins each
 * query character to the first place that fits, finds in `DateTimePicker` for
 * `dtp` the first `t` in "Date" instead of the `T` of "Time" - and so gives
 * away the bonus this module exists for. Hence the small pass over all places:
 * names are short, queries shorter, and completeness costs nothing here.
 */
export function findInName(term: string, name: string): NameFind | null {
  const wanted = fold(term.trim()).text;
  if (wanted === "") return null;

  /* The name is searched folded; `origin[i]` is where folded character `i`
     began in `name`, and `width[i]` how much of `name` it covers, so that a
     span always indexes the name as it is written. */
  const { text: lowerName, origin, width } = fold(name);
  if (wanted.length > lowerName.length) return null;
  const length = lowerName.length;
  /* Only the first folded character of an original one can start a word. */
  const startsWord = (position: number) =>
    (position === 0 || origin[position] !== origin[position - 1]) && isWordStart(name, origin[position]!);

  /* best[position] = the best bonus for the query characters so far, if the last
     one considered sits at `position`. `origins` keeps its predecessor, so that the
     match spans can be traced back afterwards. */
  let best: (number | null)[] = new Array<number | null>(length).fill(null);
  const origins: (number | null)[][] = [];

  for (let i = 0; i < wanted.length; i++) {
    const next = new Array<number | null>(length).fill(null);
    const trail = new Array<number | null>(length).fill(null);

    for (let position = 0; position < length; position++) {
      if (lowerName[position] !== wanted[i]) continue;
      const startBonus = startsWord(position) ? BOUNDARY_BONUS : 0;

      if (i === 0) {
        next[position] = startBonus;
        continue;
      }
      for (let previous = 0; previous < position; previous++) {
        const soFar = best[previous] ?? null;
        if (soFar === null) continue;
        const points = soFar + startBonus + (previous === position - 1 ? RUN_BONUS : 0);
        if (next[position] === null || points > next[position]!) {
          next[position] = points;
          trail[position] = previous;
        }
      }
    }

    best = next;
    origins.push(trail);
  }

  let end: number | null = null;
  for (let position = 0; position < length; position++) {
    if (best[position] === null) continue;
    if (end === null || best[position]! > best[end]!) end = position;
  }
  if (end === null) return null;

  /* Backwards through the trail: that yields the places hit, in reverse
     order. */
  const positions: number[] = [];
  let position: number | null = end;
  for (let i = wanted.length - 1; i >= 0 && position !== null; i--) {
    positions.push(position);
    position = origins[i]![position]!;
  }
  positions.reverse();

  const cost = (length - wanted.length) * COST_PER_CHARACTER;
  return {
    rank: best[end]! - cost,
    finds: mergeAdjacent(positions.map((at) => ({ from: origin[at]!, to: origin[at]! + width[at]! }))),
  };
}

const PLAIN = /^[\x00-\x7f]*$/;

/**
 * Case and diacritics folded away: "Café" is "cafe", "Straße" is "strasse",
 * "Müller" is "muller". `origin` and `width` say, per folded character, where
 * it began in `text` and how much of it it covers - folding may change the
 * length ("İstanbul" folds to the same length of letters, "ß" to two).
 */
export function fold(text: string): { text: string; origin: number[]; width: number[] } {
  /* Plain ASCII keeps its length and places; decomposing it character by
     character is most of a keystroke over thousands of names. */
  if (PLAIN.test(text)) {
    const origin = new Array<number>(text.length);
    for (let i = 0; i < text.length; i++) origin[i] = i;
    return { text: text.toLowerCase(), origin, width: new Array<number>(text.length).fill(1) };
  }
  let folded = "";
  const origin: number[] = [];
  const width: number[] = [];
  let at = 0;
  for (const character of text) {
    const one = character
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/ß/g, "ss")
      .replace(/\p{M}/gu, "");
    for (let i = 0; i < one.length; i++) {
      origin.push(at);
      width.push(character.length);
    }
    folded += one;
    at += character.length;
  }
  return { text: folded, origin, width };
}

/**
 * The text `fold` returns, without the offsets: plain ASCII only needs
 * lower-casing, which is what makes comparing thousands of labels per
 * keystroke cheap.
 */
export function foldedText(text: string): string {
  return PLAIN.test(text) ? text.toLowerCase() : fold(text).text;
}

/** Consecutive places become one span - otherwise the rendering marks every
    character on its own and flickers at the edges. */
function mergeAdjacent(positions: readonly MatchSpan[]): readonly MatchSpan[] {
  const spans: MatchSpan[] = [];
  for (const position of positions) {
    const last = spans[spans.length - 1];
    if (last !== undefined && last.to >= position.from) last.to = Math.max(last.to, position.to);
    else spans.push({ ...position });
  }
  return spans;
}

/* ------------------------------------------------------------------ */
/* One list against one query                                          */
/* ------------------------------------------------------------------ */

/**
 * The candidates that match the query, in the order they belong on screen. An
 * empty query returns nothing.
 *
 * The name is searched first and the group only as a fallback. A group-only
 * find stands behind EVERY name find, whatever the numbers say: someone typing
 * "struktur" means the component of that name rather than the one that happens
 * to be filed beneath it.
 *
 * The keywords come third, behind every group find: a contiguous substring,
 * unmarked, ranked by the caller's weight alone - a substring has no word
 * starts to judge that the reader could see.
 */
export function find<K extends Candidate>(
  candidates: readonly K[],
  term: string,
): readonly Find<K>[] {
  const wanted = term.trim();
  if (wanted === "") return [];
  const lowerWanted = fold(wanted).text;
  const searchesKeywords = wanted.length >= KEYWORD_MINIMUM;

  /* The tier stands beside the find and not in it: 0 name, 1 group,
     2 keyword. */
  const found: { tier: number; find: Find<K> }[] = [];
  for (const candidate of candidates) {
    const weight = candidate.weight ?? 0;
    const inName = findInName(wanted, candidate.name);
    if (inName !== null) {
      found.push({ tier: 0, find: { candidate, rank: inName.rank + weight, finds: inName.finds } });
      continue;
    }
    const inGroup =
      candidate.group === undefined ? null : findInName(wanted, candidate.group);
    if (inGroup !== null) {
      found.push({ tier: 1, find: { candidate, rank: inGroup.rank + weight, finds: [] } });
      continue;
    }
    if (
      searchesKeywords &&
      candidate.keywords?.some((keyword) => fold(keyword).text.includes(lowerWanted))
    ) {
      found.push({ tier: 2, find: { candidate, rank: weight, finds: [] } });
    }
  }

  /* The gaps between the tiers live here and not in the number: a weight the
     caller assigns should be able to turn the order within one tier and not
     mix the tiers. Array#sort is stable, so a tie falls back on the incoming
     order - without an index being carried. */
  return found
    .sort((a, b) => a.tier - b.tier || b.find.rank - a.find.rank)
    .map((tiered) => tiered.find);
}
