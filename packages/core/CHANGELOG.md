# Changes to `@umriss-ui/core`

This document describes what changes for **callers** of the package: exports,
props, behaviour.

**The numbers.** The middle digit rises when something is added; the last one
when something is repaired. The seven packages are released in step, and a rename
keeps its old name for one further minor, with a warning, before the minor after
it removes the name ([the upgrade promise, ADR-0066](../../docs/adr/0066-one-number-peers-over-the-minor-a-rename-lives-one-minor.md)).
**Whatever changes existing behaviour stands under a heading "Changed" of its
own**, no matter which digit rose, with a `Migration:` line. Whoever reads only
one section before an upgrade reads that one.

From 0.34.0 the packages share one number - five, six from 0.40.0, when the dashboard joined, and seven from 0.47.0, when alarms joined: they are released together, and a package without a change of its own still gets a heading for it.

**Names read forwards.** Where an entry below describes a name that has since
been renamed, it is named here as it is called today; string literals, and
names of things that were removed rather than renamed, stand as they stood.

**The count started again at publication.** `0.1.0` is the first version for the
registry. Before it, the package counted up to `0.10.0` inside this repository
without ever being published; those entries stand below under **internal**
numbers (`internal 0.9.0`), and where another document of this repository names
a `core` version from before the first publication, it means that internal number.
Of those, `internal 0.1.0` to `internal 0.3.0` were reconstructed afterwards — the
package stood at `0.1.0` the whole time, because it had exactly one caller and that
caller lay in the same repository — and are grouped by unit of delivery, not by
commit.

## 0.65.1 – Released in step with charts (Dec. 2026)

No change of its own; the number moves with charts, whose clicks right after new rows are no longer lost.

## 0.65.0 – Fields say what they are (Dec. 2026)

### Added

- **A typed date may name its month:** "1 Feb 2026", "Feb 1, 2026", "1. Februar 2026", with or without a leading weekday, in the language of the formats and in English. A locale's own long format is read back, "1 de febrero de 2026" too.
- **`Checkbox` takes `size`,** and follows a small place around it with a small label; the box stays as large.

### Changed

- **A read-only field looks read-only:** `Input`, `Textarea`, `NumberInput`, `TimeInput` and `Combobox` stand on a quiet ground with a weak edge, their text at full strength. Steppers and the chevron, which would do nothing, are gone.
  - Migration: Nothing; a style of your own for read-only fields may now be superfluous.
- **A `Popover` closes on a Tab past its last control,** and on a Shift+Tab before its first, and the focus goes on from its trigger.
  - Migration: Pass `closeOnTabOut={false}` to a panel that has to stay open.
- **`Checkbox` in a small place has the small label.**
  - Migration: Pass `size="md"` where the larger label is meant.
- **`ConfirmDialog` has the role `alertdialog`,** so that a screen reader announces the question with its sentence.
  - Migration: A test that finds it with `getByRole("dialog")` looks for `"alertdialog"`.
- **`Checkbox`, `Switch`, `Slider`, `RangeSlider` and `FileInput` no longer take `readOnly` in TypeScript.** The browser ignores it on them, and so did they.
  - Migration: Drop the prop, or use `disabled` where the control must not change; a controlled box without a handler takes `onCheckedChange` or `defaultChecked`.
- **`compareText` of the formats orders the numbers inside a text by their value:** "item 9" before "item 10".
  - Migration: Compare with `Intl.Collator` where the digit-by-digit order is meant.

### Fixed

- **A `Skeleton` keeps an edge under forced colours.**
- **Tabbing out of a nested panel** goes on from its trigger, also where that is the outer panel's last control.
- **A small `Switch` without a label is 24 px wide to a finger;** it looks as before.

## 0.64.0 – Holds in narrow, crowded, large and printed places (Dec. 2026)

Every component was tried with long and missing data, in narrow places, with large type, in both themes, under forced colours, on paper, in a foreign host page and by keyboard, pointer and finger; what did not hold was repaired. The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **`DateTimePicker` takes `onDraftChange`,** told of a day or time changed in the panel before Apply; Escape hands back what the panel opened with.
- **Every field takes `form`,** the `id` of a form it does not stand inside: it posts its value there and follows that form's reset, also where it posts through a hidden input. **`Combobox` takes `readOnly`:** no panel, no typing, no cross.
- **A `Menu` marks its chosen entries:** with a `menuitemradio` or `menuitemcheckbox` entry it draws a leading column with a dot or a tick.
- **The wording has 27 new keys,** in English and German: `noOptions`, `blankValue`, `notATime`, `notAColor`, `requiredHint`; for the table `exportTooManyRows`, `exportTooManyColumns`, `branchLoaded`, `columnMoved`, `columnHidden`, `columnShown`, `columnPinnedToStart`, `columnPinnedToEnd`, `columnUnpinned`, `filterColumnActive`; for the schedule `scheduleSelected`, `scheduleNotSelected`, `scheduleDragGone`, `scheduleKeyHelpReadOnly`, `scheduleOpenStart`, `scheduleMore`, `scheduleEmpty`; for the alarms `alarmActiveBehindFilter`, `alarmNoneHidden`, `alarmNoneFiltered`, `alarmNoneInView`, `alarmNoneInViewHint`. A `Wording` written out in full has to add them; one that spreads `DEFAULT_WORDING` has them.

### Changed

- **`Select` whose value matches no option shows an empty field,** no longer its first option. Nothing is posted and `required` blocks the form; an uncontrolled `defaultValue` shows once its option arrives.
  - Migration: Give the first option's value where it was meant to show.
- **`Select`, `Combobox` and `MultiSelect` say "No options" for a list without options,** and "No matches" only after a search. A given `emptyText` stands for both, as before.
  - Migration: Nothing, unless a test reads the old text.
- **`NumberInput` reads a number as it was typed, whichever separator,** or keeps the text and marks it. With both "." and "," the last is the decimal sign; a single one that cannot group is the decimal sign in every language; otherwise the language decides. The group signs the field wrote itself only group. With `decimals={0}` a fraction is marked, not run together.
  - Migration: "1234,5" typed in English is now 1234.5, no longer 12345. A text that is no number reports `null` while typed and stays, marked; it no longer snaps back.
- **A narrow `NumberInput` hides its steppers** where its number would not stand beside them.
  - Migration: Nothing; the arrow keys step as before.
- **`TimeInput` leaves an erased part empty** and reports nothing while the focus is inside. Left with every part empty it reports `null`, with only some empty the old time comes back.
  - Migration: `onValueChange` may now be called with `null` when the reader empties the field.
- **A time or a colour that is none marks the field** ("24:00", "14:75") and is not reported; it was clamped or thrown away. A typed date that is refused shows its reason under the field.
  - Migration: Nothing; a paste that was clamped before now leaves the value as it was.
- **`FileInput` with `multiple` adds a further choice or drop to the files it has;** the same file stands once. Without `multiple` a choice replaces the file, as before.
  - Migration: Where a new choice is to replace the list, set `value` to the new files.
- **A `Combobox` left with an option's label typed in full takes that option,** case and accents aside where only one matches.
  - Migration: Nothing; text that names no whole label is dropped as before.
- **`Textarea`: `rows` and `maxRows` count lines of text,** with the padding on top; at `sm` the text starts 12 px in.
  - Migration: Give one row less where the old height is wanted.
- **`Slider` and `RangeSlider` are as tall as the other fields** (32 px, 26 at `sm`). A narrow one keeps its track and writes the readout below; marks beyond `min` and `max` are left out, and labels at the ends read inwards. Under a finger the line takes the nearer thumb.
  - Migration: A layout that counted on the 20 px height gets 12 px more per slider.
- **`ColorPicker`'s panel is sized in rem,** and its R, G and B fields have no steppers.
  - Migration: Nothing; typing and the arrow keys stay.
- **`loading` no longer widens a `Button`:** the spinner takes the icon's place or lies over the label, which stays the button's name but is not visible.
  - Migration: A text to be read while loading belongs beside the button.
- **A `Button` is never wider than its place,** and a long label ends in an ellipsis.
  - Migration: `max-width: none` for a button that should run out of its place. Text beside an icon now stands in a span of its own.
- **A `Popover`, and everything built on it, follows its anchor and its content** when they move or grow, and calls `onOpenChange(false, "clipped")` when the anchor leaves the page. A `max-width` in its `className` applies, and a `Menu` is at most 280 px wide.
  - Migration: Hand the new element to `anchorRef` where the anchor is replaced while the popover stays open; set a `max-width` where a wider menu is wanted.
- **A popup takes its anchor's `color-scheme`** (ADR-0021).
  - Migration: Set `color-scheme` in the popup's `className` to override it.
- **Escape with a tooltip standing takes the tooltip only.**
  - Migration: A test that closes a dialog by Escape while a tooltip shows presses it twice.
- **`Modal` and `Drawer` enter and leave by transitions,** no longer by keyframe animations, so that one opened again while it closes does not flash.
  - Migration: CSS of your own that overrode their `animation` overrides `transition`.
- **A `LanguageProvider` or `UmrissProvider` inside another changes only what it names;** what it left out went back to English and to the defaults.
  - Migration: Pass `DEFAULT_WORDING` and `DEFAULT_FORMATS` to return to English inside another language.
- **Counts of 1,000 and more are grouped in every sentence** ("3,333", German "3.333"). Wording functions with a count take it as written as an optional last argument, `formatted`; `formatDuration` takes `options.count`.
  - Migration: An entry of your own writes `formatted ?? count` to group; without the change it keeps writing the raw number.
- **The English and the German wording were read through.** A date bound reads as a rule ("Must be between X and Y"), the colour panel's contrast "Enough" or "Too low", range panels say "date range", messages about a file, a number or a date name what is wrong, and counts of one stand in the singular. German says "anzeigen", "ausblenden" and "ausgewählt" throughout.
  - Migration: Tests that look for the old words need the new ones.
- **The key of a collapsible `Card` is named "Hide …" or "Show …" with the card's title** and ends at the content's edge.
  - Migration: A test finds it by the new name.
- **A `Link` without `size` is as large as the text around it,** and underlined inside a `p`, a `Text` or an `Alert`.
  - Migration: Give `size` where it is to differ from its text.
- **`Meter` with a value that is not finite draws an empty track and "—"** and says "No value", instead of 0 %, 100 % or "NaN%".
  - Migration: Pass 0 where nought is meant.
- **`Stat`'s edge lies outside its box like a `Card`'s,** and a middle dot parts the freshness word from its age.
  - Migration: A style that set the tile's `border-color` sets its `box-shadow`.
- **`Avatar` shows two initials at most.** Emoji and flags stay whole, leading punctuation is skipped.
  - Migration: Nothing.
- **The neutral ground of `Badge` and `Tag` is a translucent tint of the text colour,** so that it stands on any ground.
  - Migration: Nothing, unless `--u-color-surface-sunken` was used to restyle it.
- **The words of a `Tab` and the content of a `TabPanel` stand 4 px in,** as a `Breadcrumb`'s do.
  - Migration: Drop a padding of your own that made up for the ring.
- **A `Splitter` is layout-contained:** `position: fixed` inside a pane is placed against the splitter, no longer the window.
  - Migration: Portal a full-screen view or a fixed bar out of the pane.
- **`Breadcrumb` folds its first level as well** where the place is too narrow for the current page.
  - Migration: Nothing.
- **Labels, hints, `RadioGroup`, `Card` and `Stat` keep their own alignment in a centred parent.**
  - Migration: Centre them with a `className` where that was wanted.
- **`--u-font-mono` names SF Mono and Menlo before Cascadia Mono,** so that Chromium on macOS no longer sets figures in Courier where Geist Mono is not loaded.
  - Migration: An application that loads Geist Mono loads its weights 400, 500 and 600.

### Fixed

**In every component**

- **A word longer than its line breaks or ends in an ellipsis** instead of running out over the edge, and a short one stays whole beside a bar, a field or buttons.
- **Glyphs, boxes, dots and tracks grow with the reader's font size,** and calendar rows, months and toasts hold with it.
- **In a page that is not the library's own** – under CSS `zoom` or a transform, in a shadow root or an iframe, inside a `nowrap`, centred or upper-cased parent, beside a framework's `label` rule – popups stand at their trigger, dialogs are the window's size and nothing inherits what it should not.
- **On paper every row, mark and name stands,** and controls that do nothing there are left off.
- **Under forced colours** separators, disabled entries, seams, tooltips and the alert's glyph are drawn, a badge and a tag keep their whole edge inside a parent that cuts, and nothing is dimmed twice.
- **Circles and capsules are round in Chromium,** no squircles.
- **In Safari** a drag over a button, a switch or a stepper selects no text, and Tab out of a picker's panel closes it.
- **Danger text reads on menus and panels of the dark theme** (4.5 : 1).

**Fields**

- **Fields look disabled, and are, in a `<fieldset disabled>`:** also `RadioGroup`, `SegmentedControl`, `Combobox`, `MultiSelect`, `RangeSlider` and a dropped file.
- **Pressing the label of an open field closes its panel** instead of closing and opening it again.
- **`NumberInput`** takes "1,234" as it shows it, a leading plus and full-width digits, reports only a value that differs from the last, is not left red once corrected, and shows its number again after an input method composed none. A long unit gives way before the number.
- **`TimeInput` and the pickers' time fields** take "9:30", "930", "1:5" and a pasted "2:30 PM" as typed, at any speed.
- **Date pickers:** a typed date is taken on Tab or a click outside and marked where it cannot be read; the calendar follows a typed year; "Today" is the day of the click; a range previews by keyboard; a range too long for its field takes a second line; a closing picker returns the focus without scrolling.
- **`ColorPicker`** reads `rgb()` and eight digits ending in ff, keeps panel, field and value in step, and does not jump back when one scrolls away from it.
- **`Combobox`:** Enter while results load takes no row of the old list, a `readOnly` one opens and clears nothing, and leaving it never swaps the choice for one of the same label.
- **`MultiSelect`:** chips that fit are not cut, a chosen value whose option is disabled cannot be removed, and a required one says so.
- **`Select`:** a long value ends in an ellipsis, and a form reset returns to a `defaultValue` whose option came later.
- **`Slider` and `RangeSlider`:** both thumbs on one value move either way, two fingers move both, near mark labels take a second line or are left out, `NaN` stands at `min`, and a finger that starts on a `RangeSlider` and moves down scrolls the page without changing the value.
- **`Switch` and `RadioGroup` stand level with text beside them,** and `labelPlacement="start"` with a `SegmentedControl` or slider. A narrow `SegmentedControl` gives up its padding before it cuts a word.
- **`FileInput`** stays inside a narrow column and drops no new file where the list holds one twice.

**Overlays**

- **Only the surface in front answers Escape and a press outside,** with a dialog over a popover and a popover in a dialog.
- **The focus does not fall to the page** when a dialog's opener, a popover's trigger, a focused menu entry, tab, tag, tree node or alert is removed, nor when a section folds.
- **`Modal`, `Drawer`, `ConfirmDialog`:** footer buttons that do not fit wrap, and a screen reader hears the description when the dialog opens.
- **`Tooltip`** with empty content shows nothing, follows a trigger that moves, and shows one tip at a time where two would.
- **`ContextMenu`:** one menu per gesture, the innermost target's; a long press stays at the lift and runs no entry; opened again it stands at its point.
- **`Menu`:** a cut one shades the edge it goes on behind, one without entries shows no empty sheet, and a space in a typed search presses no entry.
- **Toasts:** an open deck taller than the window scrolls, a very long `duration` no longer closes at once, and dismissing by mouse leaves the focus where it was.

**Everything else**

- **`Stat`** stays inside a narrow tile, keeps its history at the foot, carries its whole figure as a title, and reads "0.0 above target" as on target.
- **`Meter`, `ProgressBar` and `Sparkline`** keep to their boxes, and an empty track is visible.
- **`Card`:** the focus ring at its edge is whole, focusing something inside prints no clipped content over the page, and a table in a flush body has no corners of its own.
- **`Tabs`, `Accordion`, `Splitter`, `ButtonGroup`:** the focus ring is drawn whole, a tab list and a splitter add no scrollbar, a folded pane takes no room, and a group's seam is one line.
- **`Breadcrumb`** keeps the current page readable in a narrow place and names its cut levels.
- **`Badge` and `Tag`** sit on the line of their text and are as wide as their words; a removable tag is named and says its key, and a double click removes one.
- **`Avatar` with an empty address shows initials;** `Spinner` and a round `Skeleton` keep their shape in a full row; a `Spinner` is heard when it appears.
- **`EmptyState`** stands in the middle of a stretched card. **`Grid`** warns in development of a measure that would leave one column.
- **`core.css` holds ASCII alone,** so a page without a charset shows no stray letters.

## 0.63.0 – A list that stays where it was scrolled (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Fixed

- **A `Tooltip` whose `content` is `null` shows nothing,** where it showed an empty box, and leaves a held finger to its trigger. A trigger whose text is only sometimes cut can keep its tooltip around it.
- **A virtualised list stays where it was scrolled** on a page with container queries, where a wide scroll could jump back by hundreds of pixels in Chromium: `TreeView`, the lists of `Select`, `Combobox` and `MultiSelect`, and `@umriss-ui/table`.

## 0.62.0 – Keys, focus and what a screen reader hears (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **`Tree.move` and `Tree.moveAndCheck` take an optional `from`:** the node to move from.

### Changed

- **A tooltip can be pointed at** (WCAG 1.4.13): it stays for 150 ms after the pointer leaves its trigger, and as long as the pointer rests on it. A press on it takes no focus and closes no popover, and no press or click on it reaches what surrounds the trigger.
  - Migration: A browser test that clicks something a tooltip covers moves the pointer away first. A `mousedown` or `pointerdown` listener of your own on `document` hears a press on a tooltip only in the capture phase.
- **`NumberInput` leaves its value alone when the focus only passes through.** It no longer rounds it to `decimals` or clamps it into `min` and `max` then, and reports nothing.
  - Migration: An application that relied on a blur to clamp a stored value clamps it itself.
- **A `FileInput` that is offered only files `accept` refuses keeps the files it had** and reports nothing.
  - Migration: Nothing, unless `onValueChange` with an empty list was read as "refused".
- **A field follows a form's reset only if the form's `onReset` did not prevent it.** It hears the reset at the form's document or shadow root.
  - Migration: Take a `stopPropagation()` out of `onReset`; it keeps the fields from following.
- **A `TimeInput`'s field id stands on its hour input** inside a `FormField`, no longer on the `role="group"` element, so that a click on the label focuses the hour.
  - Migration: Code or a test that found the group by that id finds it by its role.
- **A picker says "Selected …" only for a value picked in its panel,** no longer for one that hydration, a load, a form reset or the application brings.
  - Migration: An application that relied on it announces its own change.
- **The calendar's month arrows carry `aria-disabled` at `min` and `max`,** not `disabled`, so that the arrow that paged there keeps the focus.
  - Migration: A test reads `aria-disabled="true"`.
- **A dialog the browser closed is shown again while `open` stays true:** `Modal`, `Drawer`, `ConfirmDialog` and `CommandPalette`, after a second Escape. That includes an owner who sets `open` to false a moment after `onClose`.
  - Migration: Set `open` to false in `onClose` itself.
- **`TreeView` leaves the keys of a control inside a node to that control:** a button, a text field, a menu.
  - Migration: A node whose content was focusable and relied on Enter, Space or the arrows driving the tree calls `activate`, `toggleCheck` or `move` in its own handler.
- **An arrow, Home or End with Alt, Ctrl or Cmd is the browser's** in `TreeView`, `Tabs`, `TagGroup`, `RadioGroup` and `SegmentedControl`: Alt+← goes back. Ctrl+A in a checkable tree stays.
  - Migration: Nothing, unless such a combination was documented to your users.
- **Only the chosen `Tab` carries `aria-controls`;** the others pointed at a panel that is not in the document.
  - Migration: A test that finds a panel through a tab chooses the tab first.

### Fixed

- **An uncontrolled `RadioGroup` or `SegmentedControl` moves its mark with the arrow keys.**
- **`readOnly` holds** in `NumberInput` (arrow keys and steppers), in every field of `TimeInput` and in a clearable `Input`, which shows no cross.
- **A held stepper stops** at the bound, in a field that is disabled meanwhile, and when another stepper is pressed. The steppers also answer a click without a pointer press, as a screen reader, a switch or voice control makes it.
- **The focus no longer falls to the start of the page** after a clearing cross, a `MultiSelect` chip, a removed file or the last `Tag` was pressed by keyboard, nor after a dialog whose opener is disabled by then, nor after a press outside an open `Popover`, menu or picker that moves no focus itself.
- **Inside a shadow root** the arrow keys of menus, tabs, tags and `MultiSelect` work, dialogs and context menus give the focus back, the palette scrolls to its mark, and a field reports no blur when the focus moves into its own panel.
- **A field disabled while its panel is open closes it:** `Combobox`, `MultiSelect`, the four date pickers and `ColorPicker`.
- **`Combobox`:** typing over a chosen value marks the first find, not the row the old value had.
- **`MultiSelect`:** Tab past the panel's last control closes it, and chosen values whose options are not loaded are counted in "+N".
- **`DateRangePicker` and `DateTimeRangePicker`:** Shift+PageUp and Shift+PageDown keep the focus on the day.
- **`Modal` and `Drawer`:** a press or Escape while the dialog is leaving does not report `onClose` again.
- **`Popover`:** Escape that cancels an input method's composition leaves the panel open.
- **`Menu` and `ContextMenu`:** PageUp and PageDown go to the first and the last entry; they scrolled the page, and the menu with it.
- **`ContextMenu`:** a new `position` while it is open moves the menu there.
- **`useCommandPaletteShortcut`** leaves Ctrl+Alt+K alone, and Ctrl or Cmd with another Latin letter on the K key (Bépo, Colemak).
- **`TreeView`:** Enter and Space act on the row that has the focus, not on an active node that a search or a folded branch hides; without an active node no key press is lost.
- **`Tabs`:** a `value` that names no tab, or a disabled one, leaves the first tab reachable by Tab, and the line under the chosen tab follows a changed label, an added tab and a list first shown later.
- **`Breadcrumb`:** Ctrl, Cmd or Shift with a click on a level with `href` and `onSelect` opens a new tab or window.
- **`Textarea` with `autoGrow`** follows a change of its width, being shown after it was mounted hidden, and a form's reset.
- **`FormField`** shows the hint where `error` is `false` or an empty string.
- **An `indeterminate` `Checkbox`** keeps its dash on a click.
- **`TimeInput`** tells a screen reader that it is invalid, required or empty.
- **`Meter` and `ProgressBar`** read NaN as zero; `Sparkline` leaves values that are not finite out of its line.
- **A keystroke in a command palette over thousands of entries** takes about half the time, and an arrow key, which renders the two rows it changes, 5 ms instead of 15 with 10,000.
- **The stylesheet is about 10 kB smaller,** and a bundle without a date range picker no longer carries its presets, about 2 kB.
- **The German wording reads right:** "3 von 12 Einträgen", durations with "Std." and "Min.", the schedule's lane groups with "zuklappen" and "aufklappen" as everywhere else, and "Die eine Zeile dieser Seite ist ausgewählt."

## 0.61.0 – Words for the schedule's table (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **The wording's `scheduleTableCaption` is told whether the table lists blocked times,** as an optional fourth argument, and `scheduleSummary` how many the plan has, as `blockedTimes`. A wording of your own that reads neither goes on as it was.

### Changed

- **`Wording` has ten new required keys for the schedule,** in English and German: `scheduleNow`, `scheduleColumnGroup`, `scheduleColumnFollows`, `scheduleColumnState`, `scheduleNothingInView`, `scheduleProvisional`, `scheduleFixed`, `scheduleMuted`, `scheduleOpenEnd` and `scheduleProgress`.
  - Migration: A wording written out in full needs them; one built on the shipped English or German needs nothing.

## 0.60.0 – A verdict's words fit both sides of a limit (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Added

- **The wording's `scheduleTableCaption` is told whether the table lists milestones,** as an optional third argument. A wording of your own that takes two arguments goes on as it was.

### Changed

- **A broken limit reads "Warning limit breached" and "Alarm limit breached", in German "Warngrenze verletzt" and "Alarmgrenze verletzt".** "Exceeded" said the opposite of a value below a lower limit. `Stat`, the table's `VerdictColumn` and the calculation show the words.
  - Migration: Nothing in code; a test that looks for "limit exceeded" or "überschritten" looks for the new words.

### Fixed

- **`DateRangePicker` and `DateTimeRangePicker` write the years where a span crosses one:** the preview read "31/12 – 02/01".

## 0.59.0 – A disabled plain button reads as disabled (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Fixed

- **A disabled `Button` with `variant="plain"` reads as disabled.** Its label is the muted colour at 70 %, weaker than an enabled one in both themes and still 3:1 on the surface; the two looked alike, most of all in a table's pager on the first and the last page.

## 0.58.3 – A popover opened again leaves the page where it is; a list shows its options whole (Dec. 2026)

### Fixed

- **A popover opened again after the page scrolled leaves the page where it is.** The panel stood at its last place until it was measured, and the focus its content took there scrolled the page, by up to several hundred pixels in a `DatePicker` or a `Menu`. Opened again during its exit, its content takes the focus as on the first opening; it stayed on the trigger.
- **The `Select`'s list is as wide as its field, and wider where an option with its check does not fit**, up to the window. In a small select - the page size under a table - the check cut the chosen value.
- **An option wider than the list wraps**, in the `Select` and the `Combobox`; it ended in an ellipsis that nothing completed. A list of more than 500 options keeps the field's width and one line per option.
- **A `Card`'s actions wrap where they are wider than the card.** On a phone the last ones were cut at its edge.
- **The `ColorPicker`'s panel names its surfaces whole:** two that do not fit beside each other stand on two lines - in German the panel read "H.." and "D.." - and the contrast is written in the language's figures ("5,2:1").
- **The cross of a clearable, uncontrolled `Select` or `Input` goes when its form resets.**
- **A `SegmentedControl` with `fill` gives the air in a segment before it cuts its word.** The shares stay equal.

## 0.58.2 – Released in step with the table (Dec. 2026)

No change of its own; the number moves with the table, whose paged scroll area no longer keeps a scrollbar over blank surface.

## 0.58.1 – `API.md` gives functions their signatures; what the palette's `onClose` reports (Nov. 2026)

### Added

- **`API.md` prints every function's signature and the members of every record type with their types** (a closing section "Types in full"), so that a caller reads what a function takes and what a record's fields are without opening the source.

### Fixed

- **The sentence on `CommandPalette`'s `onClose` said that a choice reports a wish to close.** It never did: `onClose` reports Escape, an outside click and the close button, and `onSelect` closes the palette itself where the choice ends the work.

## 0.58.0 – The candidate for 1.0: one word for density, the new names, rem for what sizes with the text (Nov. 2026)

This is the last minor before `1.0.0`, and the surface is frozen with it. Every old name below works for this minor, warns once in development, and is removed in `1.0.0`; nothing else will differ between the two.

### Added

- **`UmrissProvider` warns once in development about a stylesheet that uses a renamed token.**
- **`@experimental` marks `useTree`'s `revealCount` and `Popover`'s `focusRef`**, `insideRefs`, `closeOnTabOut` and `onBlur`; `API.md` lists them apart.

### Changed

- **`UmrissProvider`'s density is `"regular" | "compact"`; `"comfortable"` still works for this minor and warns.**
  - Migration: Write `density="regular"` for `"comfortable"`; the old word is removed in 1.0.0.
- **`useDensity()` returns `undefined` where no provider set a density (it returned `"comfortable"`).**
  - Migration: Read `undefined` as not set and apply your own default.
- **`showLabel` on `Meter` and `ProgressBar` is `showValue`**, `CommandPalette`'s `onChoose` is `onSelect`, `MenuItem`'s `tone` `"default"` is `"neutral"`, and the types `Key`, `Direction`, `Align` and `Side` are `TreeKey`, `TreeDirection`, `PopoverAlign` and `LimitSide`.
  - Migration: Use the new names; the old ones work for this minor with a warning and are removed in 1.0.0.
- **The space scale `--u-space-1` to `--u-space-8`**, the icon sizes, the buttons' paddings and the widths of modal, drawer and toast are rem, each equal to its former px at a `16px` root.
  - Migration: Nothing moves at a `16px` root; at another root they grow with the text - set the token to a px value to pin one.
- **`--u-control-height-xs` is removed.**
  - Migration: Write the height where you read it (it was `1.125rem`).
- **`--u-shadow-sticky` is `--u-color-shadow-sticky`, and `--u-color-edge-hover` is `--u-edge-color-hover`.**
  - Migration: Use the new names; the old ones work for this minor, a development warning names them, and 1.0.0 removes them.
- **`qualityGood` is removed from `Wording`, `DEFAULT_WORDING` and `GERMAN_WORDING`; nothing displayed it.**
  - Migration: Delete `qualityGood` from a wording object you hand in; it has no replacement.
- **The cross of `clearable` on `Input`**, `Select` and `TreeSearch` clears the field, controlled or not, and reports the empty value through `onValueChange` and `onChange`; `onClear` is deprecated.
  - Migration: Handle the clearing in `onValueChange`; `onClear` is still called for this minor with a warning and is removed in 1.0.0.
- **`value` of `Input` and `Textarea` is `string | null` (no number, no list).**
  - Migration: Pass `String(n)`.
- **`Select` no longer takes the native `multiple`, and its `value` and `defaultValue` are `T | null`.**
  - Migration: Use `MultiSelect` for several values.
- **`hasWarned`, `mergeLanguage`, `scrollForRow`, `RowPlacement`, `WindowInput` and `PressPoint` are no longer exported.**
  - Migration: They were internals; to merge a wording spread `DEFAULT_WORDING`, to build a language use `UmrissProvider` or `LanguageProvider`.

## 0.57.0 – `API.md` lists the whole surface; `Tone` and three props types (Nov. 2026)

### Added

- **`API.md` lists the whole surface:** a member written as a method, and the members of a union beside its name. What is marked `@experimental` will stand under a heading of its own, and a deprecated member last in its table.
- **`Tone`,** the five tones as one exported type, and the props types `ToneGlyphProps`, `CalendarGlyphProps` and `FormFieldBoundaryProps`.
- **`presets` of `DateRangePicker` and `DateTimeRangePicker` takes a `readonly` array.**
- **Examples** for `defaultValue` on `FileInput`, `DateTimePicker` and `DateTimeRangePicker`, and for `ToneGlyph`, `CalendarGlyph` and `FormFieldBoundary`.

### Changed

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### Fixed

- **The browser floors are the ones the source needs: Chrome 125, Firefox 121, Safari 17.5.** The documents named Chrome 123 and Firefox 120, though `round()` and `:has()` were in use; nothing changes in a browser. A test now derives the three numbers from the source. A build that pins `cssTarget` or `browserslist` to `chrome123` or `firefox120` raises them to `chrome125` and `firefox121`.
- **`API.md` prints each glyph's own default size** (9, 10, 12 or 16), not 12 for all.
- **The doc sentences of `UmrissConfig` and `useFormField`** say what the code does; the parameter names in `Wording` are English.

## 0.56.0 – Released in step with the table (Nov. 2026)

No change of its own; the number moves with the table, whose columns now take `align` and stand at the start, centred or at the end.

## 0.55.1 – Released in step with the table (Nov. 2026)

No change of its own; the number moves with the table, whose heads now stand whole and line up with their columns in every sort state.

## 0.55.0 – A colour field, popovers that stay on their field, a clearer dark theme (Nov. 2026)

### Added

- **`ColorPicker`**, a colour field in the family of DatePicker: the trigger shows a swatch and the hex value; the panel has a saturation and brightness square, a hue strip (dragged, or moved with the arrow keys; the hue survives black and grey), a hex field, R, G and B number fields, an eyedropper where the browser has `EyeDropper`, and the new colour beside the one the panel opened with. The value is a lowercase `#rrggbb` or `null`. Done or a click outside keeps the colour; Cancel or Escape puts the old one back. `clearable` adds a cross on the trigger and Clear in the panel, both setting `null`. `swatches` lists the application's own colours as one-click choices; `contrastAgainst` names the surfaces the colour is measured against (ratio, Pass or Fail at 3:1; core's light and dark surface by default). Types `ColorSwatch`; glyph `DropperGlyph`; wording `colorTrigger` and the panel's labels, in English and German.
- **Popover's `onOpenChange(false, reason)`** says why it closes: `"escape"`, `"outside"`, `"scroll"`, `"clipped"` or `"tab"`, typed `PopoverCloseReason`. A caller that reads one argument sees no change.
- **Tokens `--u-color-surface-raised`, `--u-color-surface-raised-sunken` and `--u-color-surface-raised-pressed`**: the grounds of an overlay. Popovers, dialogs, the command palette and toasts use them.

### Changed

- **An open popover stays glued to its trigger while the page scrolls** instead of trailing it, and it stays on the side it opened on until that side runs out of room. It no longer flips back merely because its first side has room again. Its position is rounded to whole pixels.
  - Migration: nothing to change. Look at tests that measured a panel's position after scrolling, or expected it to flip back.
- **The dark theme is lighter and has more contrast between its grounds.** The page (`#121213`), surface (`#1e1e20`), sunken and pressed grounds are a step lighter. Overlays stand one lightness step above the surface they open over (`#28282c`). Edges and dividers are stronger. The secondary and muted text is a little lighter, to keep 4.5:1 on every ground. The light theme is unchanged.
  - Migration: nothing to change. A dark screenshot of your application will differ; a colour you hard-coded to match core's old dark grounds should take the token instead.

## 0.54.0 – The old callback names go; a duration formatter, a calmer MultiSelect and search, a TreeView that types like Select (Nov. 2026)

### Added

- **`formatDuration(ms, wording, { days? })`** renders a span as hours and minutes from the wording's short units, rounded to the whole minute; the alarm list, the schedule tooltip and the date-time range picker share it.

### Changed

- **The old callback names are removed**, as 0.53.0 announced: `onChange` of Tabs, Accordion and Splitter, and `onExpanded`, `onChecked`, `onActive`, `onAnchor` and `onSearch` of useTree, with their development warnings (ADR-0081).
  - Migration: Tabs, Accordion, Splitter: `onChange` -> `onValueChange`; useTree: `onExpanded` -> `onExpandedChange`, `onChecked` -> `onCheckedChange`, `onActive` -> `onActiveChange`, `onAnchor` -> `onAnchorChange`, `onSearch` -> `onSearchChange`.
- **TreeView typeahead follows Select and Menu:** typing the same letter again moves on to the next node that begins with it; different letters narrow the prefix from the active node.
  - Migration: typing "p" twice used to search the prefix "pp" and stay put; it now moves to the next node beginning with "p". Nothing to change unless you relied on the old stay-put behaviour.

### Fixed

- **A MultiSelect with thousands of chosen values** no longer stalls when toggling, selecting all or searching, and one whose selection exactly fills the field shows every chip instead of one and a counter.
- **Typing into a Combobox or MultiSelect with thousands of options** answers each key without lag; a TreeView search ignores accents and case, so "kuhlung" finds "Kühlung".
- **Link and Breadcrumb rendered on a server** (Next.js, prerendering) keep their `href` and no longer warn about an unsafe scheme.
- **A toast with `duration: Infinity`** stays until dismissed, as `0` does, instead of vanishing at once.
- **Ctrl/Cmd+K opens the CommandPalette** on Russian, Greek and Hebrew layouts.

## 0.53.0 – The old names go: a field reports only through `onValueChange`; Tabs, Accordion, Splitter and the tree name their callback too (Nov. 2026)

### Added

- **`onValueChange`** on Tabs, Accordion and Splitter; **`onExpandedChange`, `onCheckedChange`, `onActiveChange`, `onAnchorChange` and `onSearchChange`** on `useTree`, with `defaultSearch` for an uncontrolled search (ADR-0081).

### Changed

- **The deprecated `onChange(value)` is removed** from NumberInput, Combobox, MultiSelect, SegmentedControl, RadioGroup, Slider, the four date pickers and FileInput, with its development warning; on Slider `onChange` is now the native input event.
  - Migration: replace `onChange={(value) => ...}` with `onValueChange={(value) => ...}` (`onCheckedChange` on Checkbox and Switch); a Slider handler that took a number takes the event now, or moves to `onValueChange`.
- **`onChange` on Tabs, Accordion and Splitter, and `onExpanded`, `onChecked`, `onActive`, `onAnchor` and `onSearch` on `useTree` are deprecated** and warn once in development.
  - Migration: Tabs, Accordion, Splitter: `onChange` -> `onValueChange`; useTree: `onExpanded` -> `onExpandedChange`, `onChecked` -> `onCheckedChange`, `onActive` -> `onActiveChange`, `onAnchor` -> `onAnchorChange`, `onSearch` -> `onSearchChange`. The old names work in 0.53.0 and are removed in 0.54.0.

## 0.52.0 – A form field says what it did: `onValueChange` everywhere, printing, a server table with groups (Oct. 2026)

### Added

- **`onValueChange`** on Input, Textarea, NumberInput, Select, Combobox, MultiSelect, SegmentedControl, RadioGroup, Slider, the four date pickers and FileInput; **`onCheckedChange`** on Checkbox and Switch. `defaultValue` on NumberInput, Combobox, MultiSelect, the four pickers and FileInput (uncontrolled use); `name` and `formValue` on Combobox, MultiSelect, NumberInput and the pickers post the value to a form, `startName` and `endName` on the range pickers post `<name>Start` and `<name>End`.
- **`RangeSlider`** - a lower and an upper end on one track, posted as `<name>Start` and `<name>End`.
- **`TimeInput`** - a time of day as hour, minute and optional second fields, the value as the text `HH:mm`.
- **`Avatar`** - a round mark for a person or a team, a picture or initials, sizes `sm` and `md`.
- **Input `start` and `end` slots** - a unit as text, an icon or an IconButton inside the field's frame.
- **Combobox `creatable` and `onCreate`** - typed text as the value for string values (`createOption` in the wording).
- **Menu and RowActions** open on ArrowDown/ArrowUp from the trigger and have typeahead; `MenuItem` takes a `role` of `menuitem`, `menuitemradio` or `menuitemcheckbox`; the Alert shows its tone by a glyph (`ToneGlyph`).
- **Checkbox** takes `invalid` and reads FormField's error; **Popover** takes `onBlur`, `closeOnTabOut` and `role="none"`; `useCommandPaletteShortcut` takes a target window (an iframe's) and reads the real target inside a shadow root.
- **Print styles**: overlays, toasts and the skip link do not print; cards and overlays print with a hard edge; a dark application prints in the light theme.
- **`resetAnnouncer()`** is exported; call it in `afterEach` (README Testing). `API.md` ships in the package.
- **The date pickers announce the pick**: the picked date, time or range is the trigger's description and is announced in the wording's language (`pickerPicked`).
- **Wording** (English and German): `branchLoading`, `calculationMissingAll`, `dashboardHeadHint`, `ofSelected` ("2 of 3"), `selectionCount`, `toastShortcutHint`, `sortedAscending`, `sortedDescending`, `sortRemoved`, `groupFolded`, `groupOpened`, `exportDone`, `filterTerm`, `pickerPicked`, `createOption`.

### Changed

- **Every field reports its value through `onValueChange`, and Checkbox and Switch through `onCheckedChange`** (ADR-0081). `onChange(value)` on NumberInput, Combobox, MultiSelect, SegmentedControl, RadioGroup, Slider, the four date pickers and FileInput is deprecated and warns once in development; the docs, examples and README show the new names. A `value` of `undefined` reads as empty on every field, and a field switched between controlled and uncontrolled warns in development.
  - Migration: replace `onChange={(value) => ...}` with `onValueChange={(value) => ...}` (and the value form of `onChange` with `onCheckedChange` on Checkbox and Switch) - the old name works in 0.52.0 and is removed in 0.53.0; on Slider `onChange` later becomes the native event handler.
- **Select, Combobox, MultiSelect, SegmentedControl and RadioGroup take number values**; Select's `onValueChange` returns a number for an option written with one.
  - Migration: nothing changes for string values; type your handler for the value type you write.
- **Button `loading` sets `aria-disabled` and `aria-busy`, not `disabled`**, and keeps focus; a disabled button is repainted, not faded.
  - Migration: `toBeDisabled()` and `:disabled` no longer match a loading button; test `aria-busy` instead.
- **Badge wraps its text in a span** (`.text`) so that it ends in an ellipsis in a narrow parent.
  - Migration: a direct-child selector on Badge may need the span.
- **A Modal without `autoFocus` focuses its first tab stop other than the header's cross**, else the dialog; Modal and Drawer lock the page's scroll while open (inline `overflow` and `padding-right` on `<html>`, no padding under `scrollbar-gutter: stable`).
  - Migration: a test that expected the focus on Close finds it on the first field; code that sets `overflow` on `<html>` while a dialog is open is overwritten.
- **A Checkbox or Switch inside a FormField** has one accessible name, its own label.
  - Migration: a test that found it by the FormField's label finds it by the Checkbox's own.
- **Wording**: `toastDeckCount` reads "1 / n, show all messages"; the MultiSelect scope button reads "View all" (`optionScopeAll`); a toast's close button is named "<`closeToast`>: <title>"; `filteredOfTotal` takes the count of rows as a third argument for the noun's plural ("… entries"); `dashboardSizeEntry` ignores its `current` flag (still accepted) and writes no check mark - the size choice is a `menuitemradio` and draws its own.
  - Migration: an application that overrides these entries adjusts `filteredOfTotal` (third argument) and drops the check mark from its `dashboardSizeEntry`; a test that found the buttons by the old text finds them by the new.
- **Popover is a dialog named by its anchor by default**; its anchor gets `aria-expanded` and `aria-controls` where it has none, and it closes when its anchor scrolls out of a clipping box.
  - Migration: set `role` to `none` or another role where the surface is not a dialog; a test that found the surface by another role finds it by `dialog`.
- **`formats` writes dates in the Gregorian calendar for every locale**; search and `filterOptions` fold case and diacritics ("muller" finds "Müller", "strasse" finds "Straße").
  - Migration: affects `fa` (Persian-calendar output is gone) and any test that expected a diacritic search to miss.
- **The MultiSelect's options are a listbox of options** with `aria-selected` (`aria-multiselectable`), one Tab stop and roving focus, instead of a group of checkboxes; its panel and the date pickers' dialogs are named after their field and keep the focus where it was.
  - Migration: a test that found the options as checkboxes finds them as options.
- **A Combobox with a value selects its text on focus**, so typing replaces it.
  - Migration: nothing to change; look at tests that type into a focused Combobox with a value.
- **The muted text token reaches 4.5:1** on its grounds in light and dark; controls take `touch-action: manipulation`; field text follows a raised root size on touch; new tokens `--u-focus-row-color` and `--u-shadow-float`.
  - Migration: an application that relied on the old, lighter muted grey sees darker text; nothing to change in code.
- **`Tooltip.children` and `Menu.trigger` are typed** by their ref and attributes.
  - Migration: a child or trigger that does not accept a ref and DOM attributes fails to compile; wrap it in an element that does.
- **The published `package.json` carries no `scripts`.**
  - Migration: nothing changes for a caller; a tool that read the package's scripts from `node_modules` finds none.

### Fixed

- Modal, Drawer, ConfirmDialog and CommandPalette: one inside a Modal or Drawer closes only itself; a Modal hidden by Activity or a re-suspending Suspense closes its dialog and reopens it; focus returns to the opener when an open Modal unmounts, after a mouse press and after a nested dialog, also in WebKit; a synthetic Escape closes a Modal; `ModalHeader` with children renders them as the heading (`title` is optional); a closed CommandPalette mounts nothing; ConfirmDialog calls `onConfirm` once per opening, can be confirmed again after a promise settles with the dialog open, and locks Escape and the backdrop while `loading`.
- A Popover opened inside a Modal stays open when its container clips; Popover, Menu, ContextMenu and Tooltip open inside a foreign modal dialog instead of behind it, and Escape closes only the top layer; overlays, the announcer and their listeners stay in the shadow root or iframe of their anchor; on a pinch-zoomed page panels fit the visual viewport.
- Toasts: a bottom toast no longer covers a Drawer's footer buttons; closing a toast by its action after Tab no longer drops focus to the body.
- Fields: `value={undefined}` with a `defaultValue` is uncontrolled in Input, Textarea, Select and every field; a form's reset restores NumberInput, Combobox, MultiSelect, the four date pickers, RadioGroup, SegmentedControl, Slider, FileInput and Textarea's count and reports it through `onValueChange`; `onBlur` of MultiSelect and the pickers fires only when focus leaves the whole field; `ref.focus()` on RadioGroup and SegmentedControl focuses the checked option; RadioGroup draws the error look; a clearable Combobox emptied by hand gives `null`.
- NumberInput reads its own output in es, sv, nb, hr, fi and for tiny values, refuses "0 5" where the group separator is a space, steps and rounds exactly (0.2 + 0.1, -2.5, 1.005), keeps an unreadable paste marked, follows a value set while focused, shows NaN and Infinity as empty and names its unit as a description; its declarations compile for a strict consumer.
- Date pickers keep the focus on the active day across months, Tab out of an open panel closes it, an Invalid Date shows the field empty with a DEV warning, pasting into the hour or minute field sets it, the time fields are spinbuttons, typed dates are read in Arabic-Indic and Persian digits, a 30-minute daylight-saving change is flagged ambiguous, and the weekday heads stay apart at a large root font size.
- Slider snaps on the grid from `min` with the decimals of `min` and `step`; TreeView checking under a filter touches only what the filter shows; Link and Breadcrumb no longer write an `href` with a `javascript:`, `vbscript:` or `data:` scheme (a DEV warning says so).
- Looks: an Alert inside a centred place aligns its text to the start beside its glyph; disabled buttons reach 3:1 in both themes and a danger button's focus ring too; Radios draw as circles; Splitter's line holds 3:1; FileInput's crosses line up and its rows stand apart under a finger; Sparkline's `aria-label` sits on an img; VisuallyHidden causes no overflow in a non-positioned scroller; the skip link shows the library's focus ring; the Select's panel is as wide as its field and the MultiSelect panel has one scroll container at 320x256; a Stat as a dashboard widget's content is not a card in a card, and a Stat's ISO-string `asOf` warns in development.

## 0.51.0 – A page is what its frame holds: a table fills its pane, the pager says the range (Oct. 2026)

### Added

- **`EndGlyph`**, the chevron against a bar - the step to the last item of a sequence, turned for the first; drawn like every glyph of the set (`docs/glyphs.md`).
- **Wording for the pager**: `pageRange` ("13–24 of 120", "13–24 von 120"), `firstPage` and `lastPage` ("First page", "Last page"; "Erste Seite", "Letzte Seite") and `fit` ("Fit", "Passend"), in English and German.

### Changed

- **`previousPage` and `nextPage` read "Previous page" and "Next page"** ("Vorherige Seite", "Nächste Seite"): they name the table pager's glyph steps now, where they were the words "Back" and "Next" on its buttons.
  - Migration: an application that overrides `previousPage` or `nextPage` keeps its own text; a test that found the steps by "Back"/"Next" finds them by the new names.

## 0.50.0 – Straightened: dialogs focus without React's internals, tables work per change, the edges 0.49.0 left (Oct. 2026)

### Changed

- **A Modal, Drawer and ConfirmDialog mount their children when they open** and unmount them once the exit has ended, so a field with `autoFocus` gets the cursor in every React version - without a read of React's internals (ADR-0063 amended). A dialog without `autoFocus` focuses its first tab stop, and focus returns to the trigger, as before.
  - Migration: state inside a closed dialog's children no longer survives closing - a form starts afresh on the next opening; keep what must survive in the host, as the dialog's `open` already is.

### Added

- **A NumberInput says why it refused a character**: it announces once, politely, "Only digits and the decimal separator" (wording `numberRefused`, English and German) and shows its invalid look for a moment; text and value stay as they were.
- **`warnOnce(pkg, reason, message)` and `hasWarned(pkg, reason)`**: the development warning the packages on core share - once per package and reason, silent in production, the package named in the prefix.
- **The Language page shows a third language**: `formatsFor("fr-CH")` with a Sunday-first week beside the default.

### Fixed

- **The development warning about a lowered `light-dark()`** fires only for a lowered build whose page is dark from JavaScript - once, also when dark is switched on after mount; a CSS-set dark mode, an unlowered build and a themed background raise nothing (ADR-0021 amended).

## 0.49.0 – The second shakedown: lists that shrink, a flood that scrolls, five things the table lacked (Oct. 2026)

### Changed

- **`touch-scale.css` works in any import order and grows `sm` with `md`** (both 44 px under a finger; ADR-0079 amended); Tabs read `--u-control-height` like every `md` control. `xs`, menu rows, calendar days, checkboxes, switches and radios keep their size and 24 px hit areas.
  - Migration: under the opt-in, `sm` buttons (toolbars, pagination, row actions, alarm buttons) are 44 px; to keep 26 px, set `--u-control-height-sm` after the import with `:root:root`, or leave the import out.
- **Control heights are written in `rem`** (2rem, 1.625rem, 1.125rem; the opt-in 2.75rem): controls and table rows grow with the root font size. Nothing moves at a 16 px root.
  - Migration: a host that raised its root font size (or whose user did) sees larger controls; set `--u-control-height`, `--u-control-height-sm` and `--u-control-height-xs` in px to keep the old size.
- **`Formats.weekStart`** (ISO: 1 = Monday … 7 = Sunday): DatePicker, DateRangePicker and DateTimePicker start the month grid, Home/End and the weekday heads there; the `weekdays` wording stays Monday-first (ADR-0019, ADR-0024 amended).
  - Migration: a hand-written complete `Formats` object needs `weekStart: 1` for the previous behaviour; a set from `formatsFor` or spread over a built-in one has it.

### Added

- **`formatsFor(locale, timeZone?)`** is exported: a third language derives all its formats from a locale in one line, zoned when given a time zone; it takes `weekStart` from the locale's week info where the runtime offers it, else Monday.
- **DEV warnings for wrong shapes** (once per instance, silent in production): a non-`Date` value on the date pickers, a non-array value on MultiSelect, strings in `options` of Combobox and MultiSelect, a string `value` on NumberInput and Stat - the control renders empty instead of throwing; a Modal or Drawer without `onClose`.
- **A DEV warning when a lowered build keeps a JavaScript dark mode light**, naming both fixes (a `color-scheme` rule, or the CSS target at the browser floor); the Theming page and `llms-full.md` state the rule (ADR-0021 note).
- Wording, English and German: the text filter's operators, join and description, `fitAllColumns`, `schedulePlotName`.

### Fixed

- **A virtual list scrolled deep no longer goes blank when its count shrinks** (search, filter, live feed): TreeView, MultiSelect, listboxes and the table show the last rows, and the scroll height follows the shorter list.
- **NumberInput reads a typed "." by the language**: the decimal wherever "." is not the group separator (fr-CH 1234.5 stays 1234.5; German 1.234 stays a thousand); a character the field cannot read leaves text and value as they were instead of being dropped.
- **`autoFocus` inside a Modal or Drawer** keeps the focus when the dialog opens; before, it went to the close button.
- **A Modal or Drawer without `onClose`** (a JavaScript host) no longer throws on Escape, the cross or the backdrop.
- **Playwright's `check()` and `uncheck()`** work without `force` on Checkbox, Switch, RadioGroup radios, the table's selection boxes and MultiSelect options; a click on the label still toggles once.
- **The date pickers' placeholder** reaches 4.5:1 (it was 3.4:1).
- **README links resolve on npm**: links to files the package does not ship point to the repository on GitHub.

## 0.48.0 – One size on every device, and a dialog's focus where Tab would put it (Oct. 2026)

### Changed

- **`md` controls stay 32 px under a finger** (ADR-0079); the 24 px hit areas and the touch behaviours stay.
  - Migration: to keep the 44 px of 0.43.0 to 0.47.0, `import "@umriss-ui/core/touch-scale.css"`.

### Added

- **`@umriss-ui/core/touch-scale.css`**, the opt-in for 44 px `md` controls under a finger: static CSS in the tokens layer, so a server renders one markup and the size is known before the first paint. An application that wants another height writes its own media query.

### Fixed

- **A dialog Popover focuses its first tab stop**: in a radio group the chosen option, in a composite its tab stop, never a hidden element.

## 0.47.1 – Released in step with the table (Oct. 2026)

No change of its own; the number moves with the table's repaired exports.

## 0.47.0 – Words, tokens and a date for the alarm package (Oct. 2026)

### Added

- **Wording for `@umriss-ui/alarms`:** the keys prefixed `alarm` in `Wording`, `DEFAULT_WORDING` and `GERMAN_WORDING` - the list, its actions, the priorities, the lifecycle and availability states in ISA-18.2's words (Shelved, Suppressed by design, Out of service, In alarm / Returned; German Gekommen / Gegangen), the columns, the flood and chatter hints (`alarmFloodHint` takes the count and the window in minutes), "First out" and "First in flood", the banner (`alarmBanner`, `alarmBannerNone`, `alarmBannerDisconnected`, `alarmBannerMore`, `alarmBannerOpen`, `alarmBannerAlert`), the acknowledge-in-view confirmation (`alarmAcknowledgeInView`, `alarmAcknowledgeSelected`, `alarmAcknowledgeConfirm`, `alarmAcknowledgeCancel`) and the shelve reasons. English and German.
- **Tokens for alarm priorities:** `--u-color-priority-critical`, `-high`, `-medium`, `-low`, `--u-color-on-priority` and `--u-duration-alarm-flash` (1 s; `none` turns the flash off).
- **Wording `tableSelectedCount`**, the count a grid announces after its selection changed. English and German.

## 0.46.0 – Words for a locked widget and the plan's table (Oct. 2026)

### Added

- **Wording for the schedule:** `scheduleVisibleRange(from, to)`, the span the schedule says after a zoom key, and the plan's table - `scheduleShowData`, `scheduleHideData`, `scheduleTableCaption` and the column names `scheduleColumnLane`, `…Task`, `…Subtask`, `…From`, `…To`, `…Duration` and `…Findings`; the schedule's key help names the zoom keys. English and German.
- **Wording for the dashboard's lock:** `dashboardHeadLocked`, `dashboardLocked` and `dashboardLockedLine`, English and German.

## 0.45.0 – A plant's time, and dates a finger reaches (Oct. 2026)

### Added

- **A named time zone** (ADR-0076): `timeZone` in the formats, an IANA name, is the zone every date and time is written in, every day is cut in and every picker picks in; without it the reader's zone holds as before. `Formats` gains `locale`, `timeZone` and `timeZoneName`, `formatsFor(locale, timeZone)` builds a set, and `useTimeZoneLabel()` returns the zone's name where the reader's own zone is another. With a zone named a server writes the instants; only the label waits for the page to hydrate. `zoneFields`, `zoneInstant` and `zoneDayStart` are the seam the other packages read. In development, a DatePicker or DateRangePicker day value off the named zone's midnight warns once.
- **The calendar jumps.** The four date pickers' calendar has a month and a year Select between its arrows (in the month pair, on the left month), and the grid takes PageUp and PageDown (a month), Shift with them (a year), Home and End (Monday and Sunday of the week). `Formats.monthName` writes the month alone.
- **A date can be typed** in the DatePicker panel's foot, in the order of the formats in use (`17.03.1985`, `17031985`, `1985-03-17`); a digit pressed on the grid starts it.
- **`min` and `max`** on DatePicker, DateTimePicker, DateRangePicker and DateTimeRangePicker - inclusive, by the zone's day - bound the calendar, its years and months, the typed date, Today, Now and the presets.
- **Long option lists.** The Combobox's list and the Select's own list draw only the options in view above 500 options, the MultiSelect its checkboxes; drawn options carry `aria-setsize` and `aria-posinset`, and Home and End reach the ends of a list that long.
- **A Combobox that searches with the application:** `onSearch` reports what is typed, `filter={false}` shows the application's results as given, and `loading` shows a Loading line and marks the list busy. The chosen label stays when a search replaces the options.
- **`Quality`** (`"good" | "uncertain" | "bad"`, ADR-0077) and `Stat`'s `quality`: an uncertain or bad reading keeps its number, verdict and age, says its quality in a word and in the tile's name, and is marked by a dotted or wavy line under the figure.
- **`MoreGlyph`**, three dots to the glyph specification.
- **`useCommandPaletteShortcut(onOpen, { slash })`**: `slash: false` makes "/" no shortcut (WCAG 2.1.4); `CommandPaletteShortcutOptions` is exported.
- **`labelPlacement` on `FormField`**: `"start"` puts the label beside the field, in a column as wide as the new token `--u-label-width` (10rem).
- **New wording keys**, English and German: `monthSelect`, `yearSelect`, `typeDate`, `notADate`, `dateOutOfRange`, `qualityGood`, `qualityUncertain` and `qualityBad`.

### Changed

- **`Formats` has four more required members:** `locale`, `timeZone`, `timeZoneName` and `monthName`.
  - Migration: a set spread from `DEFAULT_FORMATS` or `GERMAN_FORMATS` needs nothing; a `Formats` written from scratch adds `locale: "en-GB"`, `timeZone: undefined`, `timeZoneName: () => ""` and a `monthName`.
- **A wording written out in full needs the new keys** above.
  - Migration: add the eight keys to a custom wording object, or spread the shipped one and override.
- **NumberInput asks for the text keyboard while a negative value is allowed** (`min` unset or below 0), because a phone's number pad has no minus key.
  - Migration: a NumberInput without `min` now shows the text keyboard on a phone; add `min={0}`, or the caller's own `inputMode`, to keep the pad.
- **The DateTimePicker's time fields draw no arrows under a coarse pointer**; the digits are typed.
  - Migration: none needed; a fine pointer keeps the arrows.
- **`clearable` governs clearing as a whole** on the four date pickers: without it the open panel shows no Clear either, so a field without `clearable` offers no way to empty its value.
  - Migration: an application that wants the panel's Clear passes `clearable`, which also shows the cross in the field.
- **Lists above 500 options are windowed** (see Added): an option outside the view is not in the document.
  - Migration: none for a list of up to 500 options; a test that looks for an option far down a longer list scrolls to it or types to filter first.

### Fixed

- **A Select, Combobox or Menu opened inside a Popover's panel belongs to it**: a pick in its list no longer closes the panel, and Escape closes only the innermost open surface.
- **Typing `0930` into the DateTimePicker's time fields gives 09:30 on iOS**: each digit counts, whatever the caret and the selection.
- **A MultiSelect opened by a touch no longer raises the keyboard**: the focus goes to its first enabled option.
- **The palette's "/" no longer opens** from a select or from an element with the role textbox, searchbox or combobox, and neither shortcut opens inside a modal dialog; the guard holds in an engine without `:modal`, as jsdom.

## 0.44.0 – The old names go, and server mode answers (Oct. 2026)

### Added

- **New wording keys** for what the table's server mode and export say, in English and German: `tryAgain`, `exporting`, `exportFailed`, `selectedOnPage`, `selectAllMatching`, `allMatchingSelected`, `footerOfMatches` and `exportSheetName` (the Excel sheet's name). The table, schedule and calculation move with them.
- **A scenario, Mark a stretch,** on the control room page: a trend reports a range, the scenario holds it as one value, an alarm table takes it as a row filter and the trend draws it back as a band.

### Changed

- **`ariaLabel` on `TreeView`, `Popover` and `ContextMenu` is removed** (ADR-0068); 0.43.0 renamed it `aria-label` and kept the old name for one minor.
  - Migration: write `aria-label` (TypeScript flags every use of `ariaLabel`).
- **A wording written out in full needs the new keys** above, as it did for earlier additions; a wording built on the shipped English or German needs nothing.
  - Migration: add the eight keys to a custom wording object, or spread the shipped one and override.

## 0.43.0 – One root contract, and a finger as a pointer (Oct. 2026)

### Added

- **`useContextMenuTrigger(open)`** opens a `ContextMenu` the same way on every device: on a right-click at the pointer, on the context-menu key or Shift+F10 at the target's box, and on a long press with a finger at the finger - the only way on iOS. Spread its result on the target; the click and the `contextmenu` that end a long press do not reach it.
- **A held finger shows a Tooltip.** A touch held 500 ms within 10 px shows an icon button's name, which hides 1.5 s after the lift; mouse and pen keep the hover delay (ADR-0070).
- **`createLongPress(onPress, onEnd?)`** - the long-press detector the Tooltip and `useContextMenuTrigger` use, a plain function over pointer events: it fires once, with the finger's point, when a touch pointer is held 500 ms within 10 px, and it swallows the click that ends the press.
- **A number format is Intl's options** (ADR-0069): `NumberFormat` is `"percent" | "count" | NumberOptions`, where `NumberOptions` are `Intl.NumberFormat`'s options plus `decimals`. `writeNumber(formats, n, format?)` writes a number by it, and `Formats.numberWith(options)` is cached by the options' content. `NumberInput` takes `grouping` (default `true`), so a year reads 2024.
- **A tab list with more tabs than room scrolls sideways** within its width, with no bar, and keeps the selected and the focused tab in view by its own scroll position, never the page's.
- **Clear of the safe area:** under `viewport-fit=cover` the toasts, a full-window Modal, the Drawer and the CommandPalette add each edge's hardware inset to their room. Without that viewport setting the insets are zero and nothing moves.
- **The CommandPalette shows a close cross under a finger**, and the on-screen keyboard is told what Enter does (`enterkeyhint`) in the palette, Combobox, MultiSelect's search and TreeSearch, with `autocomplete="off"`; a caller's own value wins where the field passes attributes through.
- **More contrast on request:** under `prefers-contrast: more` the secondary and muted text reach 7:1 and the edges and hairlines 3:1, in both themes.

### Changed

- **`md` controls are 44 px under a coarse pointer** - a phone, a tablet, a touch kiosk (ADR-0070). A touch laptop with a trackpad stays at 32; `sm` and `xs` are unchanged.
  - Migration: nothing to change; to keep 32 px under a finger, set `--u-control-height: 32px` in your own `@media (pointer: coarse)` block.
- **Under a finger nothing core draws is a target smaller than 24 px.** A box grows where a pad cannot reach: the free Checkbox and Switch, a radio option, the TreeView fold key, the Splitter strip, the Slider range and the NumberInput steps; a button is at least 24 px wide. The Tag remove, Alert close, FileInput remove, MultiSelect chips, Breadcrumb link, Card fold key, a SegmentedControl segment and the clear crosses take an invisible pad that changes no layout.
  - Migration: nothing to change; under touch emulation or on a touch device, look at a layout that counted on those controls' size.
- **Combobox, MultiSelect, DatePicker, DateTimePicker, DateRangePicker and DateTimeRangePicker are fields** (ADR-0068): class and style stay on the wrapper, and the ref and the rest land on the control that takes the focus - an `HTMLInputElement` for Combobox, an `HTMLButtonElement` for the others. The clause that sent `aria-label`, `aria-labelledby` and `aria-describedby` there separately is gone. No old form is kept, since an attribute stands on one element.
  - Migration: a ref typed `HTMLDivElement` or `HTMLSpanElement` is a type error - type it for the input or the button; a selector or test that found `data-*` or `id` on the wrapper finds it on the control.
- **`ariaLabel` on TreeView, Popover and ContextMenu is renamed `aria-label`** (ADR-0068). `ariaLabel` stays as a deprecated alias and warns once in development; 0.44.0 removes it.
  - Migration: write `aria-label`.
- **The built-in number formats no longer write a negative zero:** -0.0004 at one place reads "0.0", not "-0.0".
  - Migration: nothing to change; a test that expected "-0" reads "0".

## 0.42.0 – Tested in Vitest and Jest, themed from one file (Oct. 2026)

### Added

- **Core loads in Vitest and Jest with the lines its README gives.** The new "Testing" section holds `vitest.config.ts`, `jest.config.cjs` with its CSS stub and Babel config, and `umriss.setup.js` with the five polyfills jsdom lacks; `.` and `./wording/de` carry a `default` condition for Jest's resolver. The release check installs the packed package into a scratch project and runs a test from those very blocks under both runners.
- **Six tokens where a value was written into a component:** `--u-modal-width-sm`, `--u-modal-width-md` and `--u-modal-width-lg` (400, 520 and 720 px), `--u-transform-caps` (`uppercase`, read by every text in spaced capitals - Card's eyebrow, Divider's label, the caps style, the DatePicker's weekdays, the CommandPalette, the table's head and the dashboard's mode label), `--u-button-press-scale` (0.98) and `--u-label-size` (a FormField label's size, `--u-text-sm`). Each defaults to the value it replaces.
- **A brand file to copy** in the README's Styles section: the font, the six accent tokens and the charts' palette, each light and dark; a unit test holds it to the stylesheets and the contrast pairs. Type on the accent surface joins the contrast pairs at 4.5:1.
- **The layer order for Tailwind v4 and for a wrapper library** stands in the Styles section, with the one declaration each needs; it holds in either load order.
- **A "Server Components" section** says what a Server Component may do with core: render its components with props React can serialise (ADR-0067).
- **TypeScript 5.4 or newer**, stated in the Install section (the declarations use `NoInfer`); the release check compiles a strict consumer under 5.4 as well as the current TypeScript.

### Changed

- **`useFormats()` writes no date or time until the page has hydrated.** On a server and in the hydration render its instant formats (`date`, `dateShort`, `month`, `dateLong`, `time`, `dateTime`, `offset`) return an empty text; a client-only render never sees them empty. A server in another zone than the reader's no longer raises React's hydration error #418 (ADR-0060, amended). The pickers measure their field with the real formats, so their width does not jump.
  - Migration: nothing to change in an application that renders in the browser; a test that renders to a string and expects a date finds an empty text - render it in the DOM instead.

## 0.41.1 – The documentation runs where the code is (Oct. 2026)

### Changed

- **The documentation is no longer hosted.** The site on GitHub Pages is gone, and the package's `homepage` now names its README on GitHub. The running documentation of this version opens from a checkout of the tag `core-v0.41.1` with `pnpm install` and `pnpm start`, at `http://localhost:4170/umriss-ui/` - the repository README says how, under "See it running".
  - Migration: nothing to change; a bookmark or link to the old hosted site no longer resolves - open the documentation from a checkout of the tag, as described above.
- **`docs/llms-full.md` in the package stands on its own:** a link to another page points at that page's heading in the same file, a link to a place on the site that the file does not hold keeps only its text, and ADR-0032 is linked at this version's tag.
  - Migration: nothing to change; look at any tool that read `docs/llms-full.md` and followed its links to the site, which now find the heading in the same file.

## 0.41.0 – Colours survive a modern build (Oct. 2026)

### Fixed

- **A production build with Vite 8 or Next 16 keeps its colours.** Both lower `light-dark()` for their default targets, and Lightning CSS then needs two switches it sets only where the same stylesheet declares `color-scheme` - which core never did, so every token collapsed and the components lost their colours, borders and surfaces in production while the dev server looked right. Core now declares the two switches on `:root` with the light values. A mode set in CSS (an own rule, Bootstrap, DaisyUI) works in every build; a mode set only from JavaScript or a variable (next-themes, MUI, Mantine, an inline `style`) needs one rule such as `[data-theme="dark"] { color-scheme: dark; }` where a build lowers `light-dark()`, or a CSS target at the browser floor - the README says how (ADR-0021, amended).
- **A press inside a Popover, Menu or DatePicker panel in a Modal or Drawer no longer closes the dialog.** The panels stand in the dialog's top layer beside its surface, and a press on them counted as the backdrop; now only the dialog and its spacers are backdrop.
- **`ToastProvider` renders on a server.** It told a dialog by the `HTMLDialogElement` global, which a server does not have, so `next build` failed with the provider in the root layout; it now reads the node's name.
- **A click inside a Popover holds in a shadow root.** The outside click read the event's target, which a shadow root retargets to its host; it now reads the composed path.
- **Breadcrumb's folded menu follows an `href` only to http, https, mailto and tel.** It followed the address by script and so ran a `javascript:` address that React blocks on an ordinary link; relative addresses resolve against the document and still work.
- **The built declarations compile for strict consumers.** `RefProp`'s `ref` accepts `undefined`, so a consumer with `exactOptionalPropertyTypes` and `skipLibCheck: false` compiles; `@umriss-ui/core/wording/de` and `@umriss-ui/core/styles.css` resolve their types under `moduleResolution: node10`.

### Added

- **`ToastContextValue`, `FormFieldContextValue` and `FreshnessInstant` are exported**, so a library that wraps `useToast`, `useFormField` or the freshness helpers can emit its own declarations.

### Changed

- **A dialog-role `Popover` takes the focus when it opens** - its first focusable element, or the panel itself - unless its content placed the focus already. Before, the focus stayed on the trigger and the panel, portalled to the end of the page, was dozens of Tabs away; a switch user could not reach it at all. Escape still returns the focus to the trigger.
- **A non-zero number without a digit count never reads as 0.** What ten places would round to zero - 1.6e-19, say - is written in scientific notation by the formats' default number; a given `decimals` is kept as it is.
- **Development warnings fire in a Vite dev server.** The development flag is `process.env.NODE_ENV`, which every bundler replaces; it read `import.meta` before, which no consumer's build replaced, so the documented warnings never showed.

## 0.40.4 – A larger font keeps its labels (Oct. 2026)

### Fixed

- **Badge, Tag and the MultiSelect chips grow with the reader's font size.** Their height was fixed in pixels while their type is in `rem`: with the browser's font size at 200 %, a badge's descenders hung below it and a tag's or a chip's were cut. The heights are now floors - at the default size every label looks exactly as before. The MultiSelect counter and scope buttons follow the same rule.
- **A Button narrower than its text label ends it in an ellipsis** instead of spilling over its edges; the full label stays its accessible name. A label with an icon beside the text keeps its row.

## 0.40.3 – The keys of Tag and Alert are visible at rest (Oct. 2026)

### Fixed

- **The remove key of a Tag and the close key of an Alert hold 3:1 at rest** (WCAG 1.4.11). They rested so faint - 0.45 and 0.4 - that their glyph measured under 2.6:1 on the tone surfaces; a keyboard or touch user met a key they could barely see. The tag's key now rests at 0.75, the alert's at 0.5, the smallest values at which every tone holds 3:1 in both themes; hover and focus still bring them to full.

## 0.40.2 – The badge's dot is round (Oct. 2026)

### Fixed

- **The badge's dot is a circle.** Where the browser draws `corner-shape`, the build gave the dot before a badge's word a squircle, and a squircle this small is a rounded square. The dot is now round, as the sparkline's end point and the stepper's markers are; the badge itself keeps its squircle corners.

## 0.40.1 – No change of its own (Oct. 2026)

Released with the other five packages under their one number. No change of its
own.

## 0.40.0 – Words for the dashboard (Oct. 2026)

### Added

- **Wording for `@umriss-ui/dashboard`:** the `dashboard…` entries - the editing bar, a widget's menu and head, the size names, the catalogue, the built-in heading, a failed widget and every announcement - in English and German. An application that passes a complete `Wording` of its own adds them as well.

## 0.39.0 – Toasts that stay, and one provider (Oct. 2026)

### Changed

- **A toast that stays never gives way to the limit.** A toast with `duration: 0` and a `loading` toast are no longer pushed out by newer ones, and they do not count toward `limit`: the limit caps only the toasts that leave by themselves, the oldest of them giving way as before. A failure that stays until it is read is no longer lost to a burst of confirmations, and a `loading` toast stays until `update` gives its outcome. The limit is applied when a toast arrives; `update` pushes nothing out, and a `loading` toast turned into its outcome counts from the next arrival on. So the deck may hold more than `limit` toasts: every lasting one beside up to `limit` timed ones. Check pages that sent many lasting toasts and relied on the limit to clear them.

### Added

- **A second `ToastProvider` is reported in development.** An application has one `ToastProvider`, at its root; two draw two decks at the same place, one over the other. A provider that mounts while another stands in the same document now writes one `console.warn` in development. Nothing changes in production.

## 0.38.0 – Holding the toasts back, and a deck that glides (Oct. 2026)

### Added

- **`held` on `ToastProvider`** holds the toasts back for a while: for a surface the toasts must not cover, where there is no room beside it. While it is true no toast is seen, heard, pressed or reached by the keyboard, Alt + T goes to the page, and what lies under the deck's place can be seen and used as if no toast stood; a focus in the deck goes back where it came from, as with Escape. Nothing is lost, as it would be by dismissing: no countdown runs, a toast that arrives waits, and `toast()`, `update()` and `dismiss()` work as always (`dismiss()` and the limit close a toast at once, with its `onClose`; holding calls none). When it is false again every toast comes back at the deck's current place with its entrance and the time it had left; the ones that arrived meanwhile are heard then, the others not a second time. Default `false`; the example "Hold the toasts" on the Toast page shows it.

- **`type ToastProviderProps`** is exported, like the props of the other components.

- **`--u-toast-width`**, the toast's width, `360px` by default, in the Toast token group beside the four distance tokens. A plain length: read from the computed style it tells whether the deck has room beside a surface, and set on `:root` it makes the toasts wider or narrower. Up to 600 px wide the toast keeps the window's width less the side tokens.

### Changed

- **The deck glides when its distance changes.** A change of `--u-toast-inset-top`, `-bottom`, `-start` or `-end` while a toast is seen moves the deck to its new place in `--u-duration-medium` with `--u-ease-out`, as its height moves; it jumped. It glides also when the change comes in the moment a modal dialog opens or closes, so the region moves into or out of it: the deck starts where it was seen. It moves at once under reduced motion, while no toast stands (a first toast stands at its place), while held and when a hold ends; a token set again to its value, in every frame if need be, moves nothing, and a deck whose distance stays the same stands still when a dialog opens or closes, as before. A change of `position` does not glide.

- **An open deck at the top edge lays the lower card above.** Open, the card lower on the screen now lies above the one over it wherever the deck stands, so no card's shadow falls on the face of the next; at the top it was the other way round. The order turns once the cards stand apart, after `--u-duration-medium`, and at once on closing and under reduced motion. A closed deck is ordered as before.

## 0.37.0 – The toasts' distance from the window's sides (Oct. 2026)

### Added

- **`--u-toast-inset-start` and `--u-toast-inset-end`**, the toasts' distance from the window's sides. The default is the distance they had: `--u-space-5`, `--u-space-4` up to 600 px wide. Set on `:root`, the start one moves the `*-start` positions - beside a navigation rail, at the page's gutter - and the end one the `*-end` positions; on a phone, where the toast takes the window's width, each is the room at its side at every position. The center positions stay in the middle of the window, and in a right-to-left page start is the right side. With `--u-toast-inset-top` and `--u-toast-inset-bottom` every edge of the window has its token. A rule on the region's `data-along` is no longer needed, and was never safe (ADR-0045).

## 0.36.0 – Toasts stand above a modal dialog (Oct. 2026)

### Changed

- **Toasts stand above an open modal dialog and can be used there.** A toast shown while a `Modal`, `Drawer`, `ConfirmDialog`, `CommandPalette` or a `<dialog>` of your own opened with `showModal()` was open lay behind it and was inert; it is now seen, pressed, reached by Alt + T and read out. It stands at the same place in the window, and a toast that was standing does not move, restart its entrance or its clock, or call `onClose` when a dialog opens or closes behind it. Escape in the deck gives the focus back and leaves the dialog open (ADR-0063).

- **Where the toast region stands in the DOM.** While a modal dialog is open the region is a descendant of the one opened last; when it closes the region returns to the provider's `portalTarget`, else the body. A dialog opened with `show()` leaves it where it was. Check a selector or a test that expects the region under `<body>`, or that takes the one child of an open `<dialog>` for its content, and dialogs with controls in the corner where the toasts stand: they are covered there, as the page is.

- **Inside a modal dialog the toasts and the tooltips are ordered by the top layer,** not by `--u-z-toast` and `--u-z-tooltip`, so an override of either decides nothing there; a tooltip lies above a toast and a popover under it, as in the page. Outside a dialog the tokens order them as before and no `popover` attribute is set. Where the browser has no Popover API both are fixed boxes inside the dialog, ordered by the tokens, and the deck moves with a dialog that transforms itself.

### Fixed

- **A tooltip in a dialog that transforms itself stands at its trigger.** It stood off by the dialog's transform.

- **The first toast is heard where a `portalTarget` is set.** With a `portalTarget` given as a function that reads an element above the `ToastProvider`, the toast region stood in the body until the first toast and moved to the target together with it, and a live region that arrives with its text is often not read out. The region now stands in the target from the start.

## 0.35.0 – React 19 is the floor, and an import pays for what it uses (Oct. 2026)

### Changed

- **React 19 is required.** The peers `react` and `react-dom` are `>=19`; `0.34.0` is the last version that serves React 18 (ADR-0062).

- **`ref` is a prop of every component, and none is a `forwardRef` object.** A component is a plain function that takes `ref` with its props, and its props type says so: it extends the new exported type `RefProp<Element>`, with the element the component renders at its root. A `ref` works as it did; a `ref` of the wrong element type is now a type error, and code that looked for `$$typeof` on a component no longer finds one.

- **The package ships ES2022 syntax.** An application that serves older browsers transpiles it itself.

### Fixed

- **A virtualised tree that was scrolled stays where it was scrolled.** Once its active node had been moved by key, the tree pulled the view back to that node on every render, so a wheel could not leave it. The view now follows the active node only when the node moves.

- **A virtualised tree scrolls its whole length inside a container of fixed height.** Its filler rows were squeezed to nothing there, and the scroll area was only as high as its window.

### Otherwise

- **An import pays for what it uses.** Every component was a call at the top of its module, which a bundler has to keep with everything it reaches, so one `Button` brought the package. Minified and gzipped, `Button` alone is now 5.2 kB where it was 43.5 kB, `Select` 9.4 kB, and an import that uses nothing leaves 1.1 kB. A check on the built package holds it.

- **A key in a large tree costs what it costs in a small one.** The flattening was computed again for every move of the active node; at 100,000 nodes a key took 14 ms and now takes 0.3 ms.

- **`useVirtual` renders its caller only when the window of rows changes.** It used to render on every scroll event.

---

## 0.34.0 – The Dock and the alarm list's words leave (Oct. 2026)

From this version all five packages carry one number and are released
together.

### Changed

- **`--u-color-accent-active` and the wording `asOfUnknown` are removed.** No stylesheet read the token and no component read the wording; setting either did nothing. A theme or a wording that still carries them loses nothing (the type checker reports the wording key as unknown).

- **The alarm list's wording keys are removed**: the alarm, priority, lifecycle, snooze, flood, chatter, availability and alarm-column keys. A wording that still carries them is ignored at runtime and reported by the type checker as an unknown key. `verdictAlarm` and the limit model are unchanged.

- **`Dock` is removed**, with `DockProps`, `DockTool` and `DockPlace`, the eight `--u-dock-*` tokens and the wording keys `dockTools`, `dockGrip`, `dockPlace`, `dockPlaced` and `dockNoPlace` (a wording that still carries them is ignored at runtime and reported by the type checker as an unknown key). Nothing in the workspace used it. A caller that needs a strip of tools over a surface builds it from `Button`, `Tooltip` and the glyphs; `GripGlyph`, `GridGlyph` and `MeasureGlyph` stay. ADR-0013 and ADR-0014 are marked withdrawn.

- **The tree's transition functions are no longer exported from the entry**: `move`, `toggleCheck`, `expand`, `collapse`, `keysBetween`, `toggleAll`, `setChecked`, `setActive`, `setAnchor`, `typeaheadTarget`, `pathTo` and `revealPath`. `treeModel`, `allBranches` and `duplicateKey` stay, and `useTree` is what a caller drives a tree with. The same holds for `remainingChars` and `clampedHeight` of `Textarea`. No type changed.

### Fixed

- **An announcement that waits past its page no longer throws.** The library's
  voice speaks after a rest of 150 ms; where the document was gone by then - a
  test's environment torn down right after a combobox, a multi-select, the
  command palette or a copy spoke - the timer ran into `document is not
  defined` and a test run ended with an unhandled error. It says nothing now.

---

## 0.33.0 – The library's one voice, and React 18 proved (Oct. 2026)

### Added

- **`announce(text, at?)`**: the library's one voice - the polite live region the combobox, the multi-select and the command palette speak through - for another package or an application that has something to say without a visible change. A later call within 150 ms replaces an earlier one; the same words again are heard again; `at` is the element that speaks, so that inside a modal `<dialog>` it is the dialog's own region.

- **The unit tests run against React 18.3.1 and 19 in CI**, and the fields' widths are rendered to a string on a server in a test (`fieldWidth.test.tsx`).

- **`availabilitySnoozed(until, by, reason?)`**: a third, optional argument; the English and German sentences append `: ${reason}` for a non-empty reason ("Snoozed until 14:00 by M. Weber: valve being replaced" / "Zurückgestellt bis 14:00 von M. Weber: Ventil wird getauscht"). A wording of two parameters still fits the type and keeps working, with no reason in its sentence.

- **`copiedRows(count, formatted)`, `copiedCell` and `copyFailed`**: what the table says to a screen reader after Ctrl/Cmd+C ("3 rows copied", "Cell copied", "Could not copy"), in English and German. A wording that leaves them out fails its type, as with any new key.

### Changed

- **Every entry begins with `"use client";`.** The built files `dist/core.js` and `dist/wording/de.js` start with the directive, then the stylesheet import, so a bundler that splits server from client code takes each as client code. The directive is written to the built entries only; the sources are unchanged.

- **Every export is a client component.** A hook called in a Server Component now fails with React's message about a client reference, not one about `useState`.

### Fixed

- **`inert` works on React 18.** The folded panel of `Accordion` and `Card`, a `Popover` leaving and a `Splitter` pane folded to nothing wrote no `inert` attribute under 18, which drops a boolean on an attribute it does not know, so their content stayed in the tab order. The attribute is now written in the form each major reads.

---

## 0.32.0 – Words for a snooze's reason and a plan's milestones (Oct. 2026)

### Added

- **Milestone count in the schedule's summary** (`@umriss-ui/schedule`): `scheduleSummary` takes a `milestones` count and ends with "2 milestones." / "2 Meilensteine." - nothing for none.
- **Wording for the alarm list's snooze panel** (`@umriss-ui/table`): `snoozeDuration`
  and `snoozeReason`, in English and German ("Dauer", "Grund").

---

## 0.31.0 – One natural width of twenty characters (Oct. 2026)

### Added

- **Wording for the alarm list's snooze** (`@umriss-ui/table`): `snoozeAlarm`,
  `snoozeAlarms`, `unsnoozeAlarm`, `unsnoozeAlarms`, in English and German.
- **Wording for the schedule's milestones** (`@umriss-ui/schedule`):
  `scheduleMilestone(name)` - "Milestone: Release", "Meilenstein: Release".

### Changed

- **One natural width of 20 characters** (ADR-0041): `Input`, `Select` and
  `Combobox` are 20 characters wide where the place asks, up from 16 - the
  count the `MultiSelect` had; so is `Slider`. A row too full for it says
  `chars` on the field that can be narrower. `NumberInput`, `Textarea` and the
  date pickers keep theirs.
- **The slider's readout takes the room of its longest value**: the longer of
  `min` and `max` as formatted, where it was a fixed six characters.

### Fixed

- **`core.css` is a third smaller**: 158 kB where it was 228 kB. The shared
  rules every component takes (text, focus ring, caret, scrollbars) stood once
  per component in it; they stand once now. Nothing looks different.

## 0.30.0 – A card hands its height to its body (Oct. 2026)

### Changed

- **`Card` is a flex column, and its body takes the rest** (ADR-0050): a card
  the grid stretches gives the extra height to its `CardBody` - in a
  collapsible card, to the fold's wrapper and inner element - so that a `Chart`
  without `height` fills it. A card that is not stretched looks as before.
  Whatever stands directly in a card, beside `CardHeader` and `CardBody`, is now
  a flex item: its width stays, but its margins no longer collapse with its
  neighbours'.

## 0.29.0 – A calculation's empty sum (Oct. 2026)

### Added

- **`calculationNoOperands`** in the wording - "no entries", German "keine
  Einträge": what the line of a calculation's sum with no operands says where
  its formula would stand (`@umriss-ui/calculation` 0.6.0). A wording of your
  own that lists every entry needs it too.

## 0.28.0 – Grid columns of their own widths (Oct. 2026)

A grid of labels beside their values needed a `gridTemplateColumns` of its
own - the one place a screen had to be laid out in CSS. `columns` now takes a
width per column.

### Added

- **`Grid` takes a list for `columns`**, one width per column: a number in
  pixels, or `"fill"` for a share of what the other columns leave -
  `columns={[140, "fill"]}` for labels beside their values, without a
  `gridTemplateColumns` of your own. A `"fill"` column is never widened by a
  long line, as the equal columns of a count are not. The list's length is the
  column count; `minItemWidth` wins over a list as over a count. The width's
  type is exported as `GridColumnWidth`. A count behaves as before.

## 0.27.0 – The toasts below a header, and the segmented control on its own (Oct. 2026)

Two requests from an application shell. The toasts' distance from the
window's edge is a token per edge, so they can stand below a fixed header
without a selector on the toast's markup. The segmented control can stand on
its own - drawn inset, filling its place, with an icon before each word, as a
theme switch in a menu needs - and the inset drawing is now its default (see
Changed).

### Changed

- **`SegmentedControl` is drawn inset by default**: a sunken track without an
  edge, the choice a surface lifted out of it with the card shadow, the other
  words in the secondary ink and medium weight. It is still a control's
  height, with its words on a select's line in a row of fields; focus,
  invalid, disabled, forced colours and the keys are as before.
  `variant="field"` gives the 0.26 drawing - a field's edge, the choice filled
  with ink - for a row whose fields it should match box for box.

### Added

- **`--u-toast-inset-top` and `--u-toast-inset-bottom`**, the toasts' distance
  from the window's top and bottom edge. The default is the distance they had:
  `--u-space-5`, `--u-space-4` up to 600 px wide. Set on `:root`, the top one
  moves the three `top-*` positions at every width - below a fixed header - and
  the bottom one the three `bottom-*` positions. A rule on the region's
  `data-edge` is no longer needed, and was never safe (ADR-0045).
- **`SegmentedControl` takes `fill`**: it takes the whole width its place
  gives it, as a field in a column does, and shares it equally between its
  segments, their words centred. A word too long for its share still ends in
  an ellipsis. Without `fill` it is as wide as its words, as before.
- **`SegmentedOption` takes `icon`**, drawn before the word with a button's
  gap, at `--u-icon-size` (`--u-icon-size-sm` at `sm`) and hidden from
  assistive technology - the word names the possibility. Where the word ends
  in an ellipsis, the icon stays whole.

## 0.26.0 – A row of fields on one line, and the segmented control (Oct. 2026)

Controls side by side in a row of fields share one line: their words stand on
the line a field's value stands on, at either size. A new control,
`SegmentedControl`, stands in such a row as a field itself. Three things
change height or name (see Changed).

### Added

- **`SegmentedControl`**: one choice out of a few short possibilities, drawn
  as one field with a segment for each - as tall, as edged and as rounded as a
  select, the chosen segment filled with ink. To the keys and the screen
  reader it is a radio group: one tab stop, the arrow keys move and choose,
  skipping disabled possibilities. It takes `options` (`value`, `label`,
  `disabled`), `value` (`null` for none yet) and `onChange` or `defaultValue`,
  `size`, `disabled` and `name`; inside a `FormField` it takes the field's
  label, message, required and invalid state, and shows an invalid field's
  edge. It is as wide as its words, never wider than its place - a word that
  does not fit ends in an ellipsis - and fills no place by itself. Under
  forced colours the chosen segment takes the system's selection colours.
  New types `SegmentedControlProps` and `SegmentedOption`.

### Changed

- **A horizontal `RadioGroup` is as tall as a control** (32 px, 26 px at
  `sm`) instead of one line of its labels: the line of its labels lies on the
  line a field's value stands on. A layout that stacked a horizontal group
  tightly under something else grows by 12.5 px (9.5 px at `sm`). A vertical
  group is unchanged.
- **A `Checkbox` or a `Switch` inside a `FormField` is as tall as a control**,
  its label on the field line, for the same reason. Outside a `FormField` both
  are as compact as before. The checkbox takes that height from the size of
  its place (`ControlSizeProvider`); it still has one look and no `size`.
- **A `RadioGroup` inside a `FormField` is named by the field's label**
  (`aria-labelledby`). `label htmlFor` names no group, and such a group had no
  accessible name before; a caller's own `aria-label` or `aria-labelledby`
  still wins.

## 0.25.0 – Every export explained, 27 pages to configure, and a palette that keeps count (Oct. 2026)

The package explains itself where it is used: every export carries a comment,
every default a `@default` tag, every type a props table names can be imported,
and the demo lists all of it in an API index (ADR-0044). 27 of the demo's pages
open with a configurator, and every prop of a props table is shown by an
example or named as an exception. The command palette learns keywords and a
limit to its finds. Two things behave differently: a nested `UmrissProvider`
without `language` keeps the language around it, and the combobox family and
the pickers put a caller's `aria-label` and `aria-describedby` on the field
that has the focus (see Changed).

### Added

- **`keywords` on a `CommandPaletteItem`**: more words a candidate is found
  by, such as synonyms, searched but never shown. They are searched only when
  neither the label nor the group matched, and only for a query of three
  characters or more, as a contiguous run and not as a subsequence. A find
  through them stands behind every find in a label or a group and marks
  nothing. A palette without keywords finds and orders as before.
- **`maxFinds` on `CommandPalette`**: the most finds that stand at once, the
  best by rank, with a last line that says how many more there are (the new
  wording entry `paletteMoreFinds`, "26 more finds", "26 weitere Funde"). The
  screen reader still hears the count of every find. Without it, every find
  stands, as before.
- **`searchedGroup` on a `CommandPaletteItem`**: the part of `group` that is
  searched, where a prefix every candidate of a set shares would otherwise
  let its few letters find the whole set. The heading shown is still `group`.
  Without it, all of `group` is searched, as before.
- **Every type a props table names can be imported**: `TextTracking` and
  `TextLeading` (the text's letter spacing and line height) and `Align` (where
  a popover lines up with its anchor) are new public types. `DockPlace` is
  declared as its four edges itself, no longer as another name for an
  internal type; what it accepts is unchanged.
- **Every export carries a comment**, the German wording's included: what a
  component, a hook, a function, a constant or a type is for, and for a hook
  `@param` and `@returns` where its type alone does not say it. The editor shows
  it on hover, from the package's `.d.ts`. The comment on `UmrissProvider`'s
  `language` links the Language page instead of naming a source folder.
  Nothing else changes.
- **A prop's default stands in a `@default` tag** where its comment used to say
  it in words: the editor shows it on hover, and the props table in its Default
  column. Nothing else changes.
- **The demo has an API index**: `/core/api/`, the last entry of the sidebar,
  lists every export of `@umriss-ui/core` and of `@umriss-ui/core/wording/de`
  under its import path, grouped as components, hooks, functions, constants
  and types, alphabetical - each value with its comment and its declaration,
  each type with a link to its table or its definition, and the pages that use
  it. `DEFAULT_WORDING`, `DEFAULT_FORMATS` and their German twins link their
  table on the Language page. A hook or a function a page names, in its text
  or its import line, leads to its entry. `docs/llms-full.md` ends with the
  same index, in place of the appendix "The rest of the API". The library is
  unchanged.
- **`docs/llms-full.md` defines every type a props table names**: a type
  without a table of its own (`ButtonSize`, `Wording`, `Limit`) stands under
  "Types on this page" of each page that names it, with its comment and its
  members or its declaration.
- **Every wording entry is listed**, in `docs/llms-full.md` and on the Language
  page: each key of `Wording`, of the charts' `ChartsWording` and of `Formats`,
  its English beside its German and the comment its type carries. A row has an
  address of its own, `#wording-noMatches`, `#format-date`.
- **Every token listed**: the text the package carries (`docs/llms-full.md`)
  and the demo's new page Theming list every `--u-…` token, grouped as the
  stylesheet groups them, with its light and its dark value and what it is
  for. Below them, under `#charts-tokens`, the 29 `--uc-…` tokens of
  `@umriss-ui/charts`, with the core token each one takes, linked. The tokens
  themselves are unchanged.
- **Tokens are the styling API; `data-*` attributes and class names are not**
  (ADR-0045). The `--u-…` tokens change only with an entry here; the
  attributes and class names in the components' markup are internal and may
  change in any version. The page Theming says so and shows the accent for the
  application, a token for one region and a dark region; the Installation page
  links there instead of explaining the tokens itself.
- **Every page whose examples take the keyboard says its keys**: Button,
  Input, Textarea, Card, Typography, Alert and Toast have a Keyboard table of
  their own (Toast's names Alt+T and Escape on the deck); the other pages with
  a control in their examples link the pages of those controls. Button,
  Textarea, Spinner, ProgressBar, Skeleton, Alert, Toast, Stepper, Stat, Meter
  and Dock have a section Accessibility after Keyboard: the role and name, what
  is announced and when, the label to pass, and what forced colours and reduced
  motion change. In the demo, the Markdown twins and `docs/llms-full.md`; the
  components are unchanged.
- **`invalid` has an example on every control that takes it**: Input,
  Textarea, NumberInput, Switch, FileInput, Select, Combobox, MultiSelect, the
  four pickers and `TreeSearch` on the TreeView page each show "With an
  error": a field without a `FormField`, marked by a live check and tied to
  its message by `aria-describedby`. Inside a `FormField`, its `error` marks
  the field invalid by itself; the lead of each example says so. In the demo
  and `docs/llms-full.md`; the components are unchanged.
- **27 pages open with a configurator**: Alert, Badge, Button, Checkbox,
  Combobox, the four pickers, Divider, FormField, IconButton, Input, Meter,
  MultiSelect, NumberInput, ProgressBar, RadioGroup, Select, Skeleton,
  Slider, Sparkline, Stat, Switch, Tag, Textarea and Typography. The
  component stands beside a control for each prop that takes a value - a
  choice, a list, a switch, a number or a text field, bounded where the prop
  is - and under it the code of what stands there, every prop at its default
  left out. The controls, the values and the defaults come from the props
  table. In the demo; the components are unchanged.
- **Every prop of a props table is shown, or named as an exception**: new
  examples for `toast.limit`, a popover card at the right edge (`align`,
  `offset`, `hideOnScroll`), a modal that must be answered (`closeOnBackdrop`,
  `hideClose`) and a command palette over two hundred candidates (`icon`,
  `searchedGroup`, `maxFinds`); existing examples now show `step` on the
  Splitter, `weight` on a Heading, `size` on a ButtonGroup, `align` on a
  SplitButton, `emptyText` on a MultiSelect, an own `placeholder` on both
  date-time pickers and `removeLabel` on a Tag. A row a page's configurator
  sets names "Configurator" under "Shown in". The eight props left without an
  example are pass-throughs and escape hatches; the demo's list says so for
  each. The components are unchanged.

### Changed

- **An `UmrissProvider` without `language` keeps the surrounding language**
  instead of resetting its subtree to English. A provider nested for a toast,
  a portal target or a density no longer undoes the wording and the formats
  of an outer `UmrissProvider` or `LanguageProvider`. At the root, without a
  provider around it, English holds as before.
- **`Combobox`, `MultiSelect` and the four pickers take `aria-label`,
  `aria-labelledby` and `aria-describedby` on the field** – the input or the
  button that has the focus – instead of the wrapper around it, as `Input`
  and `Select` do. A field without a `FormField` can now be named and tied to
  its own message; inside one, a caller's `aria-describedby` replaces the
  field's message, as on `Input`.

## 0.24.0 – The select's own list (Oct. 2026)

### Changed

- **The `Select` opens its own list under a mouse, a pen and the keys**
  (ADR-0043) - the Combobox's, in the library's look. The system's list
  flickered as it opened in Firefox on Windows, an unstyled select too, out of
  the page's reach. Under a finger the system's picker stays. The field is
  still the native `<select>`: `value`, `defaultValue`, `onChange`, `name`,
  `required`, a form's reset, the `ref` and the `<option>`/`<optgroup>`
  children work as before. What a caller may notice: the list follows the
  page's tokens instead of the system's colours; Arrow Up and Arrow Down open
  it instead of changing the choice in a closed field; the select carries
  `aria-expanded` and, while open, `aria-activedescendant`; a test that fires
  `change` on the select still works, one that clicks an option opens the
  list first and finds the option in the `listbox`.
  `multiple` and a disabled select are unchanged.

### Fixed

- 0.23.0's "a `Select` no longer flickers as it opens" fixed the focus ring
  fading in under Chromium's list, not the flicker of Firefox on Windows; that
  one goes with the list above.

## 0.23.0 – A multiselect that clears (Oct. 2026)

### Added

- **`clearable` on `MultiSelect`**, as on `Select` and `Combobox`: a cross
  between the chips and the chevron empties the selection, without opening
  the panel; a chosen value whose option is disabled stays, as with "Select
  none". The field keeps the cross's room whether it stands or
  not, so a clearable multiselect is 26 px wider at the same `chars`, and the
  chips share what is left. The page MultiSelect shows it in "Filter
  incidents by service".

### Fixed

- **The `Combobox`'s chevron shows the pointer** and opens the panel, or
  closes it; the focus stays in the field. It showed the text cursor of the
  input beneath it.
- **A `Select` no longer flickers as it opens.** Chromium takes a click on a
  select for keyboard focus, and the focus ring faded in while the native list
  opened over it; the ring now comes at once.

## 0.22.0 – A tag keeps its descenders (Oct. 2026)

### Added

- **`--u-delay-stale`** (200 ms): the moment content being reloaded dims - a
  quick answer never flickers. `@umriss-ui/table` dims its rows by it.

### Fixed

- **A `Tag`'s text keeps its descenders.** Its line was as tall as its type,
  and the text clips for its ellipsis: a g, a y or the "kg" of a condition in
  the table's toolbar lost its tail, by a pixel in WebKit. The line is 16 px
  now, inside the tag's unchanged 22 px.

## 0.21.2 – Text that reads in a tooltip (Oct. 2026)

### Fixed

- **`Text` and `Heading` read inside a `Tooltip`.** The tooltip stands on the
  text colour, and `Text` set that same colour on itself: a tooltip built from
  `Text` stood black on black, in the dark theme light on light. The
  tooltip's content now reads the three text colours turned round - `default`
  in the tooltip's own type colour, `secondary` and `muted` stepping back
  towards its ground, each above 4.5:1 in both themes. A tooltip of plain text
  looks as before. The Tooltip page shows it in "Show how a figure came
  about".

## 0.21.1 – A long list that stays (Oct. 2026)

### Fixed

- **A tick in a long `MultiSelect` no longer empties the panel.** The hidden
  input of `Checkbox`, `Switch` and `RadioGroup` hung from the nearest
  positioned ancestor - in a popover the panel, past the list that scrolls -
  and the focus a click gave it scrolled the whole panel down to where the
  row would stand unscrolled: the panel stayed open and white. Each row now
  holds its own input; nothing moves on the page.

---

## 0.21.0 – Fields that hold still (Oct. 2026)

A field's width no longer follows what it shows, and one size reaches every
control in a place (ADR-0041). The new demo page **Sizes** shows both.

### Added

- **`chars`** on `Input`, `Textarea`, `Select`, `Combobox`, `MultiSelect`,
  `NumberInput` and the four date pickers: the width in characters of the
  field's own type - the room for its value, with its padding, glyph, cross and
  steppers added. A postcode is `chars={5}`, an IBAN `chars={27}`. Given, the
  field is that wide in every place, and never wider than its place.
- **`ControlSizeProvider`** (with the type **`ControlSize`**): every control
  with two heights inside it takes its `size` - `Input`, `Textarea`,
  `NumberInput`, `Select`, `Combobox`, `MultiSelect`, the date pickers,
  `Button`, `IconButton`, `ButtonGroup`, `SplitButton`, `Switch`, `RadioGroup`.
  A control's own `size` wins; a popover, dialog, drawer or tooltip opened from
  inside starts without it.
- **`size` on `ButtonGroup`**, for the buttons in it that say none.
- **Demo:** the page **Sizes** after FormField - a field that fills its place,
  sized to its value, a row that holds still while values are chosen (its
  widths measured live), one size for a place, narrow places.

### Changed

- **A field's width never follows what it shows.** Its root is a block: in a
  form's column, a grid's cell or a dialog it fills its place, as before. Where
  the place asks it instead - a row, a toolbar, a column lined up at the start,
  a cell sized by its content - it is its natural width: 16 characters for a
  text field, select and combobox, 20 for a multiselect, 10 for a number, 40
  for a textarea, the longest value of its formats for a date picker. Its
  value, its options, its chips and its files no longer move it: a multiselect
  stood 83, 96 and 133 px wide for none, one and two values in a toolbar, and
  a select as wide as its longest option. In a row, a field used to take the
  whole row's width; give it room with the row's own layout (`flex: 1`, a
  grid).
- **A field is never wider than its place**, and what does not fit ends in an
  ellipsis - a range of instants scrolled a 320 px page sideways. A
  `FormField` is never wider than its place either, and its hint or error
  wraps inside its field's width instead of widening it.
- **`Select`'s `selectSize` is now `size`**, as on every other field, with no
  alias. The native `size` of the `<select>` is left out.
- **`Input` and `Textarea` always render their wrapper**, and on every wrapped
  field - `Input`, `Textarea`, `Select`, `NumberInput`, `Checkbox`, `Switch`,
  `Slider`, `FileInput` - **`className` and `style` land on the wrapper**, ref
  and every other attribute on the control. `<Input style={{ width: 120 }} />`
  sizes the field. A `style` meant for the native control itself now dresses
  the wrapper.
- **`Textarea` no longer takes `cols`**; it never reached the screen.
- **Every control with `size` follows a `ControlSizeProvider`** around it.
- **The combobox's panel is never narrower than 200 px**, as the
  multiselect's is never narrower than 260.
- **Under a finger** a text field's root writes at the field's 16 px, so a
  width in characters holds there too.

## 0.20.0 – A small multiselect and combobox (Oct. 2026)

### Added

- **`size` on `MultiSelect` and `Combobox`**, `"sm"` or `"md"` (the default) -
  `Input`'s two sizes, so that a field of one's own stands level with the
  search in a table toolbar. The chips keep their size. `Select` has the same
  under `selectSize`, since `size` is the native element's own.

## 0.19.0 – A tree model that takes a match (Oct. 2026)

### Added

- **`NodeReader.matches`** - an optional predicate for the tree model. Given,
  a search runs and the predicate decides what matches; the search text is not
  read. The path rule stays: a match shows with the nodes above it, and a
  branch shown only for a descendant opens without its expanded state being
  written. `@umriss-ui/table`'s tree rows filter by their columns and
  conditions through it. Without it, nothing changes.
- **Wording for `@umriss-ui/table`'s tree rows:** `foldBranch` and
  `unfoldBranch` ("Fold rows under {row}" / "Zeilen unter {row} zuklappen" -
  apart from the row detail's expander), `levelColumn` ("Level" / "Ebene"),
  `pathRow` ("on the path to a match" / "auf dem Weg zu einem Treffer") and
  `footerTopLevel` ("Top level only" / "Nur oberste Ebene"). An application
  that implements the whole `Wording` type adds the five keys; a partial
  wording passed to the provider needs nothing.

## 0.18.0 – Buttons a step tighter (Sep. 2026)

### Added

- **`--u-button-padding`** (10px) and **`--u-button-padding-sm`** (6px), the
  room left and right of a button's label at `md` and `sm`.

### Changed

- **Buttons are tighter still**: 10px of room a side at `md` (12px in 0.17.0),
  6px at `sm` (8px), chosen on a rendered comparison of three steps. The
  heights, the type and the icon size stay; an `IconButton` stays square, and
  a `SplitButton`'s menu trigger keeps 8px a side, so that it stays a 24px
  target.
- **The date pickers' "Today" and "Clear" and the MultiSelect's "All", "None"
  and "Invert"** hang out by the new padding, so that their words still stand
  on the edge they align with.

---

## 0.17.0 – Tighter buttons, and a button for an icon (Sep. 2026)

### Added

- **`IconButton`**, a button that shows only an icon: square at the control
  heights (32px, 26px at `sm`), with a required `aria-label` that is its
  accessible name and always shows as its tooltip. The icon is the children -
  an SVG, a glyph of the set or an icon font's element - and the button sets
  its size. Everything else is a `Button`'s: the sizes, `loading` (the spinner
  takes the icon's place), `disabled`, and the variants, with `plain` as the
  default. It anchors a `Menu` as its trigger. It takes no `aria-labelledby`
  and no `title`, which would part the name from the tooltip. New type
  `IconButtonProps`.
- **`plain`**, a fifth variant of `Button` and `IconButton`: no ground, the
  secondary text colour, the sunken surface and the full text colour under the
  pointer. `ghost` stays quiet in the accent.
- **`--u-icon-size`** (14px) and **`--u-icon-size-sm`** (12px), the size of
  the icon in a button at `md` and `sm`.

### Changed

- **Buttons are tighter**: 12px of room a side at `md` (was 16px), 8px at `sm`
  (was 12px). The heights stay.
- **A `Button` sizes the SVG among its children**: a direct `svg` child of its
  label stands at `--u-icon-size`, `--u-icon-size-sm` at `sm` - the size an
  `IconButton` gives its icon. A `width` and `height` on that SVG no longer
  apply. The loading spinner takes the same size.
- **A `Tooltip` opens for keyboard focus only**, not for the focus a click
  leaves behind: after a click the tip came back over what the click had
  started, and a dialog opened by the pointer showed its close button's tip.
- **A `Tooltip` no longer describes its trigger with the words that name it**:
  a tip whose content equals the trigger's `aria-label` sets no
  `aria-describedby`, so the dock's tools, among others, are announced once.
- **`Tooltip` and `Menu` keep their trigger's ref** beside their own, instead
  of replacing it.
- **The Modal's close button and the calendar's month paging are
  `IconButton`s**: 26px squares (they were 28px and 24px) with their name as a
  tooltip.

---

## 0.16.0 – A toast of its own, and room on a phone (Sep. 2026)

### Added

- **A toast takes one `action`** (`{ label, onClick }`) - "Undo", "Show".
  Pressing it runs `onClick` and closes the toast. More than one action is a
  dialog.
- **`onClose(reason)`** on a toast, called once when it goes: `"timeout"`,
  `"dismiss"` (closed, `dismiss(id)`, or pushed out by a newer toast) or
  `"action"`. New types `ToastAction` and `ToastCloseReason`.
- **`update(id, options)`** from `useToast`, and the tone **`loading`**: a
  spinner in the glyph's place, no close button, no timer. `update` turns it
  into its outcome in place; a new tone or a new `duration` starts the time
  afresh.
- **`toast.position`** in the `UmrissProvider` (`ToastPosition`: `top-start`,
  `top-center`, `top-end`, `bottom-start`, `bottom-center`, `bottom-end`;
  default `bottom-end`) and **`toast.limit`** (default 3).
- **Alt+T** moves the focus into the toasts, Escape gives it back. The
  toasts' region carries the name of the new wording entry `toastRegion`
  while a toast stands; the deck's count is named by `toastDeckCount`
  (English and German).

### Changed

- **The toast has a shape of its own.** A fixed width of 360px (on a phone the
  window's width less 16px), a tone rail at its edge, and the glyph as the
  first character of the title, 16px, with no disc behind it - a wrapped title
  returns to the left edge. Danger, warning and neutral draw a ring, a
  triangle and a ring around their marks.
- **Several toasts stand as a deck**: the newest in front with a count
  ("1 / 3"), two edges behind it. The deck opens under the pointer, with the
  keyboard focus inside it, on its count, or with Alt+T; while it is open,
  every countdown stands still - before, only the toast under the pointer
  held, and the keyboard focus held none.
- **At most three toasts stand at once.** The oldest gives way to a new one,
  as if closed (`toast.limit` sets another number). Before, they stacked up
  without an end.
- **A horizontal `Stepper` measures its room.** Too narrow for each label on
  one line beside its marker, the labels stand beneath the markers; narrower
  still - five steps on a phone - the steps take a column, as
  `orientation="vertical"` does. The list says which as `data-fit` (`row`,
  `stacked`, `column`). Before, the labels ran into each other and the lines
  struck them through.
- **`CardHeader`'s actions wrap beneath the title** once the title would get
  less than 8rem beside them. Without actions and without folding, the
  header renders no empty actions area.
- **`Checkbox` and `Switch` stand at the label's first line**, not at the
  middle of a label that wraps.

### Fixed

- **The pickers' clearing cross no longer covers the value.** On a touch
  screen it stands for good, and in a field as narrow as its value it lay on
  the last digits ("18.03.2026").
- **`FileInput`'s file list stays inside the zone**: a long name ends in an
  ellipsis, and its size and cross stay in sight.
- **A clearable `Input` of `type="search"` shows one cross**, not the
  browser's beside its own; a text wider than any `Input` ends in an ellipsis.
- **`Textarea`'s count stands clear of the resize grip.**

---

## 0.15.0 – A step for dense surfaces (Sep. 2026)

### Added

- **`--u-control-height-xs`** (18px), the small control on a dense surface.
  `@umriss-ui/table` gives it to the fields and buttons inside a table at
  `density="compact"`, under a fine pointer. Like every token it can be
  overridden at `:root`.

### Fixed

- **`NumberInput size="sm"`'s steppers are never taller than the field.**
  At a field shorter than 21px they stood out above and below it.

---

## 0.14.1 – Found by search (Sep. 2026)

### Fixed

- **The package's description and keywords say what it is in the words a
  search uses**, and the demo it links to addresses every page by a path
  (`…/core/<page>/`) instead of a hash, with the page's text readable before
  the demo starts. Old `#/<page>` links still land. Nothing in the package's
  code changed.

---

## 0.14.0 – Words for a table's rows (Sep. 2026)

### Added

- **Seven wording keys for `@umriss-ui/table`'s row editing** (ADR-0036):
  `newRow` ("New row" / "Neue Zeile"), `saveRow`, `discardRow`, `deleteRow`,
  `deleteRowAsk` ("Delete?" / "Löschen?"), `keepRow` and `saveOrDiscardFirst`
  ("Save or discard this row first" / "Erst diese Zeile speichern oder
  verwerfen"). An application that implements the whole `Wording` type adds
  them; a partial wording passed to the provider needs nothing.

---

## 0.13.1 – A round end point in Safari (Sep. 2026)

### Fixed

- **The end point of a `Sparkline` with `width="fill"` is round in every
  browser.** It was a round cap inside the stretched drawing, which Chromium
  drew round and Safari stretched with the line - a dot crossed by a flat
  ellipse. It is now drawn on its own, 5 px, at the end of the line, and keeps
  its ground under forced colours.

---

## 0.13.0 – A tile's history across the tile (Sep. 2026)

### Added

- **`Sparkline` takes `width="fill"`**: it is as wide as its container and as
  high as `height` or a stylesheet says, and the drawing follows its box. The
  line keeps its 1.5 px stroke and the end point stays round, however far it
  is stretched. The default stays 96 px - a row width, for cells.

### Changed

- **A `Stat`'s history fills the tile.** It ran at a fixed 96 × 28 px, and a
  tile in a wide grid kept its line in the first third and the rest empty.
  Now it runs across the tile beneath the figures, 32 px high; in a tile of
  380 px and more it stands beside the figures and takes their height. The
  tile decides by its own width (a container query), not by the window's.
- **The freshness line stands with the figures**, above the history, not
  beneath it: it speaks about the value.

---

## 0.12.1 – A popover's own surface (Sep. 2026)

### Changed

- **`Popover` brings the overlay's surface**: the ground, the medium corners,
  the overlay shadow and the edge forced colours draw, on the panel itself.
  A popover used directly - with its content drawing the surface - lost its
  shadow and its round corners to the panel's scroll clip and stood flat on
  the page. Padding and inner layout stay the caller's; a `className`
  restates the surface where one needs another, as `Menu`, the pickers and
  the table's panels do. A caller that drew the surface in its content can
  drop that.

---

## 0.12.0 – Popovers that stay by their trigger (Sep. 2026)

### Added

- **Wording for the table's icon keys' tooltips:** `columnForwardHint`,
  `columnBackwardHint`, `pinToStartHint`, `pinToEndHint`, `unpinHint`
  ("Move forward", "Move backward", "Pin to start", "Pin to end", "Unpin";
  German "Nach vorn", "Nach hinten", "Am Anfang fixieren", "Am Ende fixieren",
  "Fixierung lösen") and `filterHint` ("Filter", German "Filtern"). Short,
  without the column: the keys' accessible names keep it. An application that
  implements the whole `Wording` type adds the six keys.

### Changed

- **A popover flips across as it flips along.** Where the edge its caller asks
  for (`align`) would push the panel out of the window and the other edge
  would not, it lines up with the other one; where neither fits, it is centred
  under its trigger if that fits; only then is it pushed against the window's
  edge. It grows out of the corner it really stands at. Before, a panel that
  did not fit was pushed against the edge and lined up with nothing. `Menu`,
  the date pickers, `Combobox`, `MultiSelect`, `ContextMenu` and every other
  panel on `Popover` follow.
- **A popover that fits on neither side keeps its trigger in view.** It takes
  the side with more room, is cut to it and scrolls in itself - where that
  side has at least 240 px. Below that it is pulled into the window as before,
  over its trigger if need be. Before, every such panel was pulled over its
  trigger: a column menu at a laptop's height hid the button that opened it.
- **A popover keeps the window's 8 px margin when it only just fits.** A
  panel that fitted to the pixel stood flush against the window's edge.
- **A tooltip gives way to its trigger's own panel.** While the trigger says
  `aria-expanded="true"`, the tooltip does not show, and a press hides it. A
  tooltip over a filter key stood over the filter's panel.

### Fixed

- **A tall popover no longer sticks out of the window at the bottom.** It was
  measured while its entrance animation still scaled it down, and placed as if
  it were four per cent smaller.
- **A scroll inside a popover no longer throws it back to its top.** It was
  taken for a page scroll and the panel measured anew.
- **`DateRangePicker` and `DateTimeRangePicker` on a narrow window.** The
  presets widened the panel to the window while the months below stood one
  month wide, and the time row of `DateTimeRangePicker` pressed "From" and
  "To" into each other; the presets now wrap within the months, and below
  600 px the two times stand one under the other.

---

## 0.11.0 – Data-dense applications (Sep. 2026)

### Added

- **Wording for the schedule's blocked time:** `scheduleBlockedTime` ("Blocked
  time", German "Sperrzeit") on the ghost of a drag held back from it, and
  `scheduleInBlockedTime(label)` ("In blocked time (Leave)", German "In der
  Sperrzeit (Urlaub)") in the tooltip and the readout. `scheduleSummary` gets
  the field `blocked`, the subtasks in blocked time, and says it only where it
  is not zero. An application that implements the whole `Wording` type adds
  the two keys.

### Changed

- **The alarm wording keys follow `@umriss-ui/table`'s new names** (ADR-0035),
  with no deprecated aliases. A partial wording passed to the provider names
  the new keys; an application that implements the whole `Wording` type
  renames them.

  | Before | Now |
  |---|---|
  | `lifecycleStandingUnacknowledged`, `lifecycleStandingAcknowledged` | `lifecycleActiveUnacknowledged`, `lifecycleActiveAcknowledged` |
  | `lifecycleClearedUnacknowledged`, `lifecycleClearedAcknowledged` | `lifecycleResolvedUnacknowledged`, `lifecycleResolvedAcknowledged` |
  | `standingUnacknowledged(count)` | `activeUnacknowledged(count)` |
  | `availabilityShelved(until, by)`, `availabilityShelvedShort` | `availabilitySnoozed(until, by)`, `availabilitySnoozedShort` |
  | `availabilitySuppressedByDesign` | `availabilitySuppressed` |
  | `availabilityOutOfService` | `availabilityDisabled` |
  | `hiddenFromOperation(count)` | `hiddenAlarms(count)` |

  The default texts change with them. English: "Active, unacknowledged",
  "Resolved, acknowledged", "3 active alarms, unacknowledged", "Snoozed until
  12:00 by M. Keller", "Suppressed", "Disabled", "Hidden: 3". German
  (`@umriss-ui/core/wording/de`): "Aktiv, unquittiert", "Behoben, quittiert",
  "3 aktive Meldungen, unquittiert", "Unterdrückt", "Deaktiviert",
  "Ausgeblendet: 3"; "Zurückgestellt" stays.

- **The schedule's wording keys follow its renamed terms** (ADR-0035): a
  transport is a dependency, setup and teardown are lead-in and lead-out, and a
  late transport is a violated dependency. The keys are renamed in one cut, with
  no alias; an application that hands in a whole `Wording` object of its own
  renames its entries. The English texts read "Lead-in", "Lead-out",
  "Dependency" and "Violated dependency", the German ones "Vorlauf", "Nachlauf",
  "Abhängigkeit" and "Abhängigkeit verletzt"; the key help follows a dependency
  instead of a transport.

  | Before | Now |
  |---|---|
  | `scheduleSetup` | `scheduleLeadIn` |
  | `scheduleTeardown` | `scheduleLeadOut` |
  | `scheduleTransport` | `scheduleDependency` |
  | `scheduleLateTransport` | `scheduleViolatedDependency` |
  | `scheduleLateBy` | `scheduleViolatedBy` |
  | `scheduleSummary`'s field `late` | `violated` |

---

### Fixed

- **`useVirtual` adopts a row height half a pixel off the expected one.** It
  ignored anything up to 0.5 px, so rows of 37.5 px under a `rowHeight` of 37
  left the scrollbar of twenty thousand rows ten thousand pixels short.
- **A disabled `FileInput`'s zone says it is disabled** (`aria-disabled`): its
  hint and key text belong to the inactive control, and a screen reader and a
  contrast check now read them as such.

## 0.10.0 – Everything the comparison asked for (Sep. 2026)

### Added

- **`--u-shadow-sticky`**: the colour a sticking part's shadow starts from -
  `@umriss-ui/table`'s pinned blocks and its stuck group header. Light as
  before; dark is black at 50 % instead of the text colour at 9 %, which read
  as a glow on the dark ground.
- **The Windows contrast mode** (`forced-colors: active`, forced-colors 01,
  02). Forced colours drop every box-shadow and repaint every ground, and the
  library draws its rings, edges and depth as box-shadows: a focused control
  lost its ring, a button became a word, a field a line of text, a menu text
  floating over the page. Every ring now carries `outline: 2px solid
  transparent` and every edge or depth `outline: 1px solid transparent` - both
  invisible until forced colours paint them in a system colour - and the states
  that were a ground alone take a system colour: the tab's underline, the
  switch that is on, the progress bar's and the meter's fill, the checkbox's
  mixed dash, the radio's dot and the divider's line; the list cursor of
  `Combobox` and `CommandPalette`, the active `TreeView` node and the chosen
  days, range and preset of the date pickers an outline in the selection
  colour. Buttons, badges, tags and `MultiSelect`'s chips keep an edge. Nothing
  changes outside forced colours.
- **`docs/llms-full.md`**, the package's documentation as one Markdown file for
  a coding agent, in the npm package and pinned to its version: every demo page
  with its import line, its examples' source, its props tables and why it is
  built as it is, and the declaration of every other export. The same text
  stands online as <https://romanhaendler.github.io/umriss-ui/core/llms-full.txt>,
  with an index of the pages beside it (`llms.txt`).
- **Every component takes a `ref`, a `className`, a `style` and the rest of
  the DOM props** at the element a caller lays out - a tooltip on a `Stat`, a
  measured `Card`, a `data-testid` anywhere. New for `Badge`, `Card`,
  `CardHeader`, `CardBody`, `Combobox`, `CommandPalette`, `ConfirmDialog`,
  `EmptyState`, `FormField`, `Meter`, `Modal`, `ModalHeader`, `ModalBody`,
  `ModalFooter`, `MenuItem`, `MenuSeparator`, `MultiSelect`, `Skeleton`,
  `Sparkline`, `Spinner`, `Stat`, `Tabs`, `TabList`, `Tab`, `TabPanel`,
  `TreeView`, `TreeSearch` and the four pickers. The `<dialog>` takes it for
  `Modal`, `ConfirmDialog` and `CommandPalette`; the field's wrapper for the
  pickers, `Combobox` and `MultiSelect` (the id from `FormField` stays on the
  control inside); the `role="tree"` list for `TreeView`. All of them are
  `forwardRef` components, so the ref also arrives under React 18.
- **`Tabs` work uncontrolled**: `defaultValue` names the first tab, and the
  tabs switch on their own; `value` and `onChange` are both optional now.
  Without either, every tab is a tab stop until one is chosen.
- **`Card` can be controlled**: `collapsed` folds it from outside, and
  `onCollapsedChange` reports the header's button - controlled, the card
  folds once `collapsed` follows; beside `defaultCollapsed` it is a message.
- **`Switch`**: on or off, taking effect at once - a native checkbox under
  `role="switch"` with its label beside it, `checked`/`defaultChecked`, sizes
  `sm` and `md`, `invalid` (set by `FormField` with an error). The class goes
  to the label, ref and rest to the input, as for `Checkbox`.
- **`Slider`**: one value on the native range input, drawn with tokens -
  `value`/`defaultValue` with `onChange(value)`, `min`, `max`, `step`, `marks`
  (a number, or `{ value, label }`), `format` for the mono readout
  (`showValue`) and `aria-valuetext`. Arrows by a step, PageUp/PageDown by a
  tenth of the range, Home/End to the bounds, the same on every engine.
- **`Drawer`**: the `Modal`'s dialog entering from an edge, `side="right" |
  "left"`, with `ModalHeader`, `ModalBody` and `ModalFooter` inside; its width
  is the new token `--u-drawer-width` (400px).
- **`ProgressBar`**: how far a task has come, `role="progressbar"` -
  determinate with `value` from 0 to 1, indeterminate without; `valueText`
  for a count, `showLabel` for the percentage. No tone: progress is no
  verdict. New token `--u-duration-sweep` for the indeterminate bar.
- **`Accordion` / `AccordionItem`**: sections behind headers that are buttons
  with `aria-expanded` inside a heading (`headingLevel`), `type="single" |
  "multiple"`, `value`/`defaultValue` as a list with `onChange`, arrow keys,
  Home and End between the headers, `disabled` items.
- **`Breadcrumb`**: `items` from the root to the current page, the last
  `aria-current="page"`, each a link (`href`), a button (`onSelect`) or both -
  with `onSelect` the caller routes. Where the trail does not fit, its middle
  levels fold into a menu, measured from the trail's own widths.
- **`Combobox`, `MultiSelect` and `CommandPalette` say what VoiceOver leaves
  out of a list**, through one polite live region the library shares: the
  number of options on opening and on every letter of the search ("4
  options", the empty text where none is left), the option the arrow keys
  moved onto with its state ("Gamma, selected", "Beta, unavailable"; the
  palette's find with its group), and in the multi-select what Enter in the
  search, a chip or Backspace added or removed. It speaks once the keys rest
  for 150 ms, the charts' readout pause, and inside a `<dialog>` from the
  dialog's own region.
- **`Splitter`**: two panes and the line between them, the APG window
  splitter - `orientation="horizontal"` side by side or `"vertical"` stacked,
  `value`/`defaultValue` as the first pane's share in per cent with
  `onChange(value)`, `min`, `max` and `step`. The line is a focusable
  `role="separator"` (`separatorLabel` names it after the first pane): the
  pointer drags it, the arrows of its axis move it, Home and End take it to
  the bounds, Enter collapses the first pane to `min` and restores it.
- **`Stepper`**: where a procedure stands - `steps` (`label`, `description`,
  `failed`) and the index `current`, as an ordered list in a row or a column
  (`orientation`). The current step is `aria-current="step"`; every other
  step's state - done, upcoming, failed - is a word beside its label for a
  screen reader and a tick, number or cross in its marker. It has no keys:
  moving on is the caller's.
- **`FileInput`**: the native file input behind a key, inside a zone that
  takes a drop. `accept` and `multiple` hold for a drop as they hold in the
  dialog (a refused file is named beneath the list), the chosen files stand
  listed with their size and a cross each, `value` with `onChange(files)` or
  uncontrolled, `invalid` from `FormField`. What a drop or a removal leaves
  is written back into the input, so a form sends what the list shows. The
  class goes to the zone, ref and rest to the input. Nothing is uploaded.

### Changed

- **`scheduleKeyHelp` names T beside the brackets**, in English and German:
  `@umriss-ui/schedule` takes `t` and Shift+T as equals of `]` and `[`, since
  a German keyboard reaches the brackets only with AltGr. A wording of one's
  own keeps its text until it says so too.

- **The final polish of the new components and of forced colours**
  (core-foundations 07, core-layout-extras 04, forced-colors 04). The
  indeterminate `ProgressBar` rests with its segment in the middle of the
  track, its ends fading, and sweeps from there - with animations off it no
  longer reads as a share done. The key of a `Breadcrumb`'s folded levels is
  as tall and as wide as a small key and underlines its dots; the trail
  grows to that height when it folds. An invalid `Slider` draws its track
  with the fields' danger edge. The `Splitter`'s line carries the grip glyph
  in its middle, quiet at rest and darker under the pointer. Under forced
  colours the primary `Button` has an edge of two pixels (the second
  inside, so it stands as large as its neighbours) and a `Badge` keeps its
  dot in the text colour.

- **A new key in `Wording`: a shelf as one word** (for `@umriss-ui/table`'s
  alarm list, whose availability is now a badge), in English and German:
  `availabilitySnoozedShort` ("Shelved", "Zurückgestellt"). The sentence
  `availabilitySnoozed` stays - in the badge's tooltip and in what is
  spoken. An application that implements the whole `Wording` type itself no
  longer compiles until it adds it.

- **Two new keys in `Wording`: a table over a server** (for
  `@umriss-ui/table`'s manual mode), in English and German:
  `selectAllOnPage` ("Select all on this page") and `exportPageLabel`
  ("Export page"). A partial wording passed to the provider is merged as
  before; an application that implements the whole `Wording` type itself no
  longer compiles until it adds these two.
- **`pageOfPages` takes the numbers formatted as well**: a third, optional
  argument `{ page, total }` carries them in the provider's formats, and the
  English and German wording write those - "Page 1 of 100,000", "Seite 1 von
  100.000", since a table over a server has that many pages. Below a thousand
  pages nothing changes, and a wording of one's own that reads two arguments
  still compiles.
- **Eleven new keys in `Wording`, for `Splitter`, `Stepper` and
  `FileInput`**, in English and German: `splitter` (the separator's name
  where the caller gives none), `stepDone`, `stepUpcoming` and `stepFailed`
  (a step's state beside its label), `chooseFile` and `chooseFiles` (the
  key), `dropFile` and `dropFiles` (the words beside it), `removeFile(name)`
  and `fileNotAccepted(name)`. A partial wording passed to the provider is
  merged as before; an application that implements the whole `Wording` type
  itself no longer compiles until it adds these eleven.
- **Four new keys in `Wording`: what the lists announce**, in English and
  German: `optionCount(count)`, `optionActive(label, { selected, disabled,
  group })`, `optionAdded(label)` and `optionRemoved(label)`. A partial
  wording passed to the provider is merged as before; an application that
  implements the whole `Wording` type itself no longer compiles until it adds
  these four.
- **`CommandPalette` no longer renders a `role="status"` element of its own.**
  The count of finds is spoken through the shared region, which the palette's
  `<dialog>` now holds as its last child once something was said; it is also
  said on opening when `restingItems` stand, and for a query that finds
  nothing (`paletteNoFinds`).
- **A new key in `Wording`: `editCell(column, row)`**, the name of a cell's
  editor in `@umriss-ui/table`'s grid mode ("Edit Setpoint: TIC-101"), in
  English and German. A partial wording passed to the provider is merged as
  before; an application that implements the whole `Wording` type itself no
  longer compiles until it adds it.
- **Three new keys in `Wording`: the column menu's pin keys** (for
  `@umriss-ui/table`'s pinned columns), in English and German:
  `pinColumnToStart(column)`, `pinColumnToEnd(column)` and
  `unpinColumn(column)`. A partial wording passed to the provider is merged as
  before; an application that implements the whole `Wording` type itself no
  longer compiles until it adds these three.
- **Five new keys in `Wording`: the wording of an alarm's availability** (for
  `@umriss-ui/table`'s alarm model and list), in English and German:
  `availabilitySnoozed(until, by)`, `availabilitySuppressed`,
  `availabilityDisabled`, `hiddenAlarms(count)` and
  `columnAvailability`. A partial wording passed to the provider is merged as
  before; an application that implements the whole `Wording` type itself no
  longer compiles until it adds these five.
- **Three more keys in `Wording`, for the new components**, in English and
  German: `progress` (a `ProgressBar`'s name where the caller gives none),
  `breadcrumb` (the landmark's name) and `breadcrumbFolded` (the key of the
  folded levels). The same holds as above: a partial wording merges, a whole
  `Wording` of an application's own needs the three.
- **What `...rest` may not override.** `Stat` keeps its role and the name it
  has read, `Meter` its role and `aria-value*`, `Spinner`, `TreeView`,
  `TabList`, `TabPanel` and `MenuItem` their role, `Tab` its role, ids and
  tab stop, even where a caller passes the same attribute. A caller's
  `aria-label` still names a `Meter`, a `Spinner`, a `Modal` or the
  `CommandPalette`.
- **A caller's handler runs first and can prevent the component's own**:
  `onCancel` and `onMouseDown` of `Modal` and `CommandPalette` (a
  `preventDefault` keeps the window standing), `onKeyDown` of `Combobox` and
  `CommandPalette` (heard in the capture phase, before the field inside),
  `onClick` and `onKeyDown` of `MultiSelect`'s field, and `onClick` of `Tab`
  and `MenuItem`, which ran first before but could not prevent.

### Fixed

- **A drawer from the right no longer shoots in too far and jumps back.**
  The browser gives a modal dialog `overflow: auto`; the focus landing in the
  sheet while it still stood off-screen scrolled the dialog towards it. The
  drawer's dialog is clipped now.
- **A drawer from the left fades as it leaves**; its entrance rule outweighed
  the exit and it vanished at once.
- **"1 hr"**, not "1 hrs", in the English `hoursShort`.

---

## 0.9.2 – Today's dot, one chevron (Sep. 2026)

### Changed

- **Today is marked by a dot beneath its figure**, no longer by an outline.
  The outline read like the keyboard focus beside it; the focus is now the
  only ring in the calendar. On a chosen day the dot takes the ink's type
  colour. Applies to all four pickers.
- **Select, Combobox and MultiSelect draw their chevron with `AngleGlyph`**,
  turned down: the one stroke width of every glyph, a shade smaller and
  rounder than the CSS angle it replaces.

---

## 0.9.1 – Depth work on the pickers and the select family (Sep. 2026)

### Fixed

- **A compact date field's placeholder is compact.** `size="sm"` shrank the
  value but left the placeholder at the comfortable size; it now matches an
  `Input` of size `sm`. Applies to all four pickers.
- **A `Select` showing its placeholder option (`value=""`) reads muted**, like
  the `Combobox`'s placeholder and the pickers'. It stood in full ink.
- **The pickers' ghost keys at the panel's edge align with the calendar**:
  "Today", "Now" and "Clear" stood a key's inset in from the grid, the
  hairline and the TIME label above them.

---

## 0.9.0 – A token for figures (Sep. 2026)

### Added

- **`--u-tracking-figures`** (`-0.01em`), the tracking of figures set in Geist
  Mono. It carries exactly the value that stood written out in the number
  field, the input's numeric mode, the date picker's field, the multi-select's
  count and chip, and the data-viz figures; nothing moves.

---

## Target environment: applications that render in the browser

The library is aimed at client-side rendered applications. The markers a
server-rendering framework expects at the client boundary (`"use client"` at the
head of the modules) are missing **on purpose**. That is a decision, not an
omission.

The reason: practically every component of the package holds state, hangs on
focus, pointer events or layout measurement, and on the server would be nothing
but a shell. The annotations would therefore enable nothing that is missing
today — they would open a guarantee (this package runs under server rendering)
that nobody checks and that breaks silently at the first extension. Server-side
rendering is not on the plan; should it ever arrive, it will be decided as a
delivery of its own and noted here.

For the caller that means: in an application with server rendering, the
components of this package belong behind a client boundary of their own — a
module on the caller's side that carries `"use client"` and imports from there.

---

## 0.8.0 – Motion, one stroke, one canon of states (Sep. 2026)

### Added

- **`--u-text-mono`** (`0.75rem`), the size of figures set in Geist Mono inside
  a control or a cell, and **`--u-leading-none`** (`1`), the line height of a
  box as tall as its type. Both carry exactly the value that stood written out
  in eight and six places before; nothing moves.

- **A motion vocabulary** in `tokens.css`, naming the distinctions the
  library makes: `--u-ease-exit` (an exit that starts at once),
  `--u-duration-press` with `--u-transition-press` (the press point),
  `--u-transition-path` (something turns or slides), `--u-duration-draw` and
  `--u-delay-draw` (the checkbox's tick), `--u-duration-exit-fast` (a panel or
  tooltip leaves), and for continuous processes `--u-duration-spin`,
  `--u-duration-shimmer`, `--u-ease-steady` and `--u-ease-swell`. Every
  motion in the library's stylesheets now reads one of them.

- **`CalendarGlyph`** (with `range`) and **`ClockGlyph`**, the date and time
  pickers' characters, in the shared set beside `CrossGlyph` and the others.

- **Three pressed surfaces**: `--u-color-surface-pressed`,
  `--u-color-accent-subtle-pressed` and `--u-color-danger-subtle-pressed`, the
  step below the sunken, subtle-accent and subtle-danger hovers. Each holds
  4.5:1 under the type that stands on it, in both themes.

### Changed

- **`--u-transition` runs on `--u-ease-out`.** The collective token for hover
  and colour carried the CSS keyword `ease-out`; it now carries the library's
  own curve (`cubic-bezier(0.22, 1, 0.36, 1)`), which until now reached only
  the few transitions that named it. Every hover, focus-edge and colour change
  in core, table, schedule and calculation starts more decisively and lands
  more softly; its duration (120 ms) is unchanged. An application that
  overrides `--u-transition` is not affected.

- **Exits leave instead of retracing.** `Modal` enters by scale and opacity
  from its centre (the 8 px rise is gone) and leaves by fading where it
  stands, on `--u-ease-exit` instead of `ease-in`; its backdrop follows the
  same curves. The leaving `Toast` glides out on `--u-ease-exit` as well.
- **Press points take 80 ms.** The pressed glyphs of `Alert`, `Tag`,
  `NumberInput` and the date picker's time stepper ran on the 120 ms of a
  hover; they now take the button's press duration.

- **Overlays unfold from their trigger.** Every panel on `Popover` - `Menu`,
  `ContextMenu`, the lists of `Combobox` and `MultiSelect`, the panels of the
  four date pickers - enters by scale and opacity from its motion origin, the
  corner facing its trigger (a panel below a start-aligned trigger grows from
  its top left; a flipped one from its bottom). It used to slide 6 px. On
  closing it stays for `--u-duration-exit-fast` (100 ms), inert, and fades
  where it stands; it no longer disappears in the same frame. `Tooltip`
  follows the same pattern from the edge facing its trigger, and each `Toast`
  grows out of the bottom right corner it stands in. Under reduced motion all
  of them appear and go at once. `Select` keeps the browser's own list.

- **Every glyph draws one stroke width at one nominal size** – 1.4 per 10
  units, so the rendered stroke follows the size a glyph is set at. The
  `Alert`, `Modal` and `Toast` close crosses, the `Tag` and `MultiSelect`
  remove crosses are now `CrossGlyph`: the Modal's cross is slightly heavier,
  the Tag's and the chip's slightly lighter. The calendar's paging arrows, the
  `ButtonGroup` arrow and the `Combobox` tick go from 1.5 and 1.8 to 1.4.
  The date pickers' calendar leaf and clock are drawn anew at nominal size 10
  and set at 12 pixels instead of 13; the range picker's leaf shows a bar
  instead of an arrow. The `Toast` tone symbols keep their look, drawn in the
  nominal box, their dots as strokes. Held by a check (`docs/glyphs.md`).

- **One canon of interaction states.** Hover changes the surface, a press
  changes it more strongly, focus is `--u-focus-ring` and nothing else, and
  disabled dims to half and reacts to nothing. What that changes:
  - *Pressed*: every quiet key now sinks while it is pressed - `Button`
    `secondary` and `ghost`, the close keys of `Modal`, `Toast` and `Alert`, the
    remove key of `Tag`, the clear keys of the fields, the steppers, the date
    picker's pages, days and presets, the items of `Menu`, the options of
    `Combobox` and `MultiSelect`, the rows of `TreeView` and `CommandPalette`,
    the tools of `Dock`, the chips and the counter of `MultiSelect`, the
    collapse key of `Card`, and the empty boxes of `Checkbox` and `RadioGroup`.
    Before, only the primary and danger buttons darkened.
  - *Focus*: a `Menu` item reached by the keyboard carries the ring instead of
    the hover surface, and so does a `MultiSelect` chip, which showed its focus
    in the danger surface.
  - *Disabled*: the fields (`Input`, `Textarea`, `Select`, `Combobox`,
    `NumberInput`, `MultiSelect`, the date pickers' trigger and time fields),
    `Checkbox`, a `Tabs` tab, a `Menu` item, a `Combobox` option and a `Dock`
    tool dim to half opacity, as `Button` and `RadioGroup` always did, instead
    of being repainted in a sunken ground and muted type. A disabled `Dock`
    tool shows the not-allowed cursor.
  - `Checkbox` has a hover edge on its empty box, as `RadioGroup` has.
  - `NumberInput`'s steppers settle on the glyph (0.8) like the date picker's,
    instead of scaling the whole key to 0.9.

### Fixed

- **Disabled elements reacted underneath.** A disabled `Tabs` tab darkened
  under the pointer; a disabled time stepper of the date pickers came back to
  full presence and its hover surface when the pointer entered its group; the
  × of a disabled `MultiSelect` chip appeared under the pointer; and the
  pointer moved `Combobox`'s cursor onto a disabled option (the arrow keys
  still reach it).
- **A hover took the focus ring away.** On a focused `Button` `secondary`,
  `Checkbox` or `RadioGroup` the hover edge replaced the ring while the pointer
  rested on it; on the date pickers the chosen day, the ends of a range and the
  preview's end dropped the ring the same way.

---

## 0.7.0 – A text token for danger (Sep. 2026)

### Added

- **`--u-color-danger-text`**, the danger tone as type, beside
  `--u-color-danger` as surface — the split the accent has long had with
  `--u-color-accent-text`. It holds 4.5:1 on the subtle danger surface, the
  surface and the page ground in both themes.

### Changed

- **Danger text reads `--u-color-danger-text`.** In the dark theme it is
  lighter (`#d86f66` instead of `#d0655c`); the surface value measured only
  4.40:1 on `--u-color-danger-subtle`. It applies where danger is type: the
  danger tone of `Badge`, `Tag` and the `Alert` title, the `FormField` error
  and required mark, the exceeded `Textarea` count, the danger `Menu` item,
  the removing `MultiSelect` chip, the alarm verdict and the lost freshness of
  `Stat`. Surfaces, edges, focus rings and the `Toast` icon keep
  `--u-color-danger`. The light theme is unchanged. A caller who drew danger
  text with `--u-color-danger` should switch to the new token.

---

## 0.6.0 – The wording of the grouping (Sep. 2026)

### Added

- **The wording of the table's grouping and aggregates**, English and German:
  the footer's minimum, maximum, range, count, distinct values and an aggregate
  of one's own; the grouping section and its entry per column, "Grouped by",
  removing the grouping or a level, fold all and unfold all, "No value",
  "continued", the fold's and the group box's names, and the calendar week. A
  caller who builds a complete `Wording` of their own has nineteen entries to
  add.

---

## 0.5.0 – The wording of the calculation (Sep. 2026)

### Added

- **The wording of `@umriss-ui/calculation`**, English and German: the four
  operators as symbols and as words, `calculationEquals`,
  `calculationApproximately` and the approximation note, `calculationPercent`,
  the two reasons for an absent quantity (`calculationMissing`,
  `calculationDivisionByZero`), the target phrases, the worst-verdict marker,
  `calculationSource`, the disclosure labels and `calculationOperandCount`. A
  caller who builds a complete `Wording` of their own has twenty-two entries to
  add.

---

## 0.4.0 – One focus, and fields on the iPhone (Sep. 2026)

### Changed

- **Focus is a crisp two-pixel accent edge, on every component.**
  `--u-focus-ring` was a soft 4px glow at 20 %, and fields drew an accent edge
  inside it; now it is `0 0 0 2px` in the accent, for fields, buttons,
  checkboxes, radios, tags, rows and links alike. An invalid field keeps its
  danger colour while focused (new token `--u-focus-ring-danger`). A caller who
  set `--u-focus-ring` keeps their value.
- **On a touch screen, fields write at 16px** (`pointer: coarse`). Below that,
  Safari on iOS zoomed the page into the field and left it zoomed.
- **A loading button is no longer faded to half.** It stays locked, but at full
  strength, so its spinner is visible - in the dark theme it all but vanished.

### Fixed

- **Popovers stand in the visible part of the window.** They measured it with
  `innerWidth`/`innerHeight`; on an iPhone with the page zoomed and the keyboard
  up, a combobox's list stood above the field and cut off at the left. They now
  read `visualViewport` and follow it as the keyboard comes and goes. The same
  measure places the tooltip.
- **No browser outline beside the focus edge.** Input, Combobox, Select and the
  DatePicker trigger lacked `outline: none`; Safari drew its blue ring outside
  the accent edge.
- **TreeView's loading spinner** takes the secondary text colour instead of the
  muted one, which was barely visible on the dark surface.

## 0.3.2 – Phones, touch and a review (Sep. 2026)

### Changed

- **A handler a caller hands in runs beside the component's own instead of
  replacing it.** `Tab` took an `onClick`, `MenuItem` an `onClick`, `TabList`,
  `Tag` and `RadioGroup` an `onKeyDown`, `NumberInput` an `onFocus`, `onBlur`
  and `onKeyDown`, and `TreeView` an `onFocus`, `onBlur` and `onScroll` through
  their spread props - and with them the component's own work: a tab that did
  not switch, an entry that left its menu open, a tag Delete did not remove, a
  radio group the arrows did not move, a tree whose focus stopped following the
  active node. `NumberInput` was the sharpest case: a form library's `onBlur`
  took the commit on leaving, and the field then counted as focused for good
  and took no value from outside any more. The caller's handler now runs first;
  where a key handler calls `preventDefault()`, the component leaves that key
  alone.
- **Paging a calendar takes the active day along.** The arrow buttons of all
  four pickers move the active day - which carries the grid's one tab stop - by
  the same month, the 31st landing on the last day of a shorter month. Left
  behind in the month paged away from, it took the stop with it, and Tab went
  past the grid. The focus stays on the arrow that paged.

### Fixed

- **A popover never leaves the window.** Its panel is capped at the window with
  eight pixels of air (`max-width: calc(100vw - 16px)`, `max-height:
  calc(100dvh - 16px)`) and scrolls in itself beyond that; a panel that fits
  neither above nor below its trigger is pulled into the window, over the
  trigger if need be, instead of hanging out of it.
- **A popover measures its panel exactly.** It read the rounded
  `offsetWidth`/`offsetHeight`, and half a pixel decided whether a panel at the
  window's edge fitted or stuck out.
- **The range pickers fit a phone.** Below 760px the presets of
  `DateRangePicker` and `DateTimeRangePicker` stand above the months as a row;
  below 600px the two months stand one below the other.
- **The × of `Select` and of the pickers stands on a touch screen.** It faded
  in on hover, which a finger has not; on `(hover: none)` it now stands whenever
  there is a value.
- **`Sparkline` keeps its width in a flex row.** It shrank with the row; it is
  now `flex: none`.
- **Escape closes the popover and nothing more.** A menu, picker or select panel
  inside a `Modal` took the modal down with it, because the same key is the
  dialog's close request. The popover now keeps the key to itself.
- **The first opening moves the focus as well.** `Menu` and `ContextMenu` put
  the focus on their first entry, `MultiSelect` into its search and the pickers
  onto the active day - but not on the first opening of each: the panel was
  hidden (`visibility: hidden`) until its first measurement, and a hidden
  element takes no focus. It is now transparent for that pass, which is never
  painted. `Menu` and `MultiSelect` also moved their focus in an effect that ran
  before the panel stood; they now do it the moment it arrives, as `ContextMenu`
  already did.
- **Tab out of an open menu goes on from the trigger.** The panel is portalled
  to the end of the page, and a Tab from an entry went to the top of the page.
  `Menu` and `ContextMenu` now give the focus back first, and the Tab moves on
  from there.
- **`Modal` is named by its header.** `ModalHeader`'s `title` promised to name
  the window for the screen reader; a `<dialog>` takes no name from its
  content, so it said only "dialog". The dialog now points at the heading with
  `aria-labelledby` - an `aria-labelledby` or `aria-label` of the caller's still
  wins.
- **An uncontrolled `RadioGroup` is entered at its choice.** It wrote a tab stop
  on the initial option and, since no render follows a choice, kept it there:
  Tab came back to the initial option rather than the chosen one. Uncontrolled,
  it now leaves the tab stop to the browser's own rule for radio groups.
- **`Tooltip` adds to its target's description.** While it stood, it replaced
  the target's own `aria-describedby`, and a field's hint went silent.
- **An input method's Enter chooses nothing.** In `CommandPalette`, `Combobox`
  and the search of `MultiSelect`, the Enter that ends a composition (Japanese,
  Chinese, Korean) was taken as a choice.
- **`NumberInput` writes its first value in the notation of the formats.** The
  first render used the default notation and the next one corrected it, so an
  application with `GERMAN_FORMATS` saw `1,234.5` for a frame. Its description
  still spoke of German notation as well; it names the formats now.
- **The line under the chosen tab follows a late font.** It was measured before
  the font had loaded and stood a pixel or two beside its tab until the window
  changed size; it is measured again once the fonts are ready.
- **A `Dock` unmounted in the middle of a drag ends the drag.** Its Escape
  listener on the window outlived it, and a later Escape reported a place for a
  dock that no longer existed.
- **`Alert`'s `dismissLabel` names its real default** - the wording's "Close
  message", not "Close".

---

## 0.3.1 – The README catches up (Sep. 2026)

Nothing in the code changed. The README that shipped with `0.3.0` still said
the formats default to German notation, and so did the line on `NumberInput`;
both describe ADR-0024 now, with the import that takes `GERMAN_FORMATS` beside
`GERMAN_WORDING`.

The `0.3.0` entry below listed `formatsFor(locale)` as added. It is not
exported — it builds `DEFAULT_FORMATS` and `GERMAN_FORMATS` inside the package
and nothing else — and the entry is gone.

---

## 0.3.0 – English formats, and the context menu (Sep. 2026)

### Changed

- **The formats are English.** `DEFAULT_FORMATS` writes `en-GB` on a 24-hour
  clock: `17/03/2026`, `09:05`, `1,234.5`, `74%`, "3 minutes ago", and English
  collation. Until now it wrote `de-DE` whatever the wording said (ADR-0024;
  ADR-0019 left this decision open on purpose).
- **German ships as a pair.** `GERMAN_FORMATS` stands beside `GERMAN_WORDING`
  behind `@umriss-ui/core/wording/de`, so a German application takes both
  halves of its language in one import:
  `language={{ wording: GERMAN_WORDING, formats: GERMAN_FORMATS }}`. An
  application that hands in the wording alone now gets German words over
  English notation - which is what the library shipped before, and why the
  decision was made.
- **`NumberInput` reads the notation it writes.** Its parser no longer assumes
  a German dot and comma; the separators are measured off the formats
  (`separatorsOf`), so a field under any notation - including one an
  application replaced - reads its own output back. `parseNumber` and
  `filterInput` take the separators as a last argument, defaulting to the
  default notation.
- **What did not move:** the CSV export of `@umriss-ui/table` keeps its decimal
  comma and its semicolon (a machine format for a spreadsheet, argued at its
  site), and the German test fixtures that measure a property *of* German stay
  German.

### Added

- **`separatorsOf(formats)`** and `DEFAULT_SEPARATORS`: the group and decimal
  separator a notation writes, measured rather than declared.
- **Three wording entries for `@umriss-ui/schedule`'s lane groups**:
  `scheduleFoldGroup`, `scheduleUnfoldGroup` and `scheduleLaneCount(count)`,
  in English and in `GERMAN_WORDING`. An application that supplies a complete
  `Wording` of its own gains three required entries — which the type says, at
  compile time, as it is meant to (ADR-0019).

### Released together

`@umriss-ui/core` was already on `latest`; `@umriss-ui/charts`,
`@umriss-ui/table` and `@umriss-ui/schedule` join it with this delivery, and
the four are released together: the schedule stands on core and charts, and the
table's candidate peered on `^0.2.0` and would have refused this core.

## The context menu (Sep. 2026)

From `.scratch/schedule/spec.md`, ticket 01, and
`.scratch/schedule-refinement/spec.md`, ticket 03.

### Added

- **`ContextMenu`** — the menu opened at a point instead of under a trigger, for
  a right-click on a surface that is not a button. Controlled (`open`,
  `onOpenChange`, `position` in client coordinates, `ariaLabel`), built on
  `Popover`, with `MenuItem`, `MenuSeparator` and the menu's keyboard. The focus
  returns to where it stood when the menu opened.
- **Wording:** `scheduleLaneRefused`, `scheduleOverlap`, `scheduleViolatedDependency`,
  `scheduleGhostTimes`, `scheduleLeadIn`, `scheduleLeadOut`,
  `scheduleDependency`, `scheduleRoute`, `scheduleOverlapWith` and
  `scheduleViolatedBy`, for `@umriss-ui/schedule`, in both shipped wordings. An
  application that hands in a whole `Wording` object of its own adds the nine.

---

## 0.2.0 – Styles that load themselves, and touch nothing else (Sep. 2026)

Delivery report for `.scratch/styles-without-side-effects/spec.md` (ADR-0021).
The second version on the registry. The middle digit rises because `theme`
leaves `UmrissProvider` and the base layer leaves the stylesheet - read
**Changed** before upgrading from `0.1.0`.

### Changed

- **No stylesheet import any more.** `dist/core.js` imports its own stylesheet;
  `import { Button } from "@umriss-ui/core"` is the whole setup.
  `@umriss-ui/core/styles.css` stays exported and is optional.
- **No base layer.** The rules on `html`, `body`, `*`, `:focus-visible`,
  `::selection`, `input`/`textarea` and the page's scrollbars are gone. An
  application that relied on them for its own page - margin, font, background,
  box model, selection colour - sets them itself. Every component carries what it
  needs: its text context, `box-sizing` and squircle corners on its own elements
  and their `::before`/`::after`, a focus ring on every element it puts into the
  tab order (the calendar's days and month arrows, the range presets and the
  close buttons of `Modal` and `Toast` included), caret, autofill look and
  scrollbars on its own fields and scroll containers.
- **Cascade layers.** Every rule lies in `umriss.tokens`, `umriss.base` or
  `umriss.components`. CSS an application writes outside a layer wins over the
  library whatever its specificity and loading order, and a token is overridden
  with `:root { --u-… }`.
- **Light and dark are `color-scheme`.** Tokens with two values are
  `light-dark(<light>, <dark>)`. `:root[data-theme="dark"]` is gone and
  `color-scheme` is no longer set on `:root`: an application sets
  `color-scheme` (most theme libraries already do), and one that sets nothing
  stays light.
- **`UmrissProvider` has no `theme`** - the prop, `UmrissConfig.theme` and the
  `Theme` type are removed - and it writes nothing onto the document any more,
  including the `data-density` attribute no stylesheet read. `density` works as
  before, through context.
- **Browsers:** Chrome 123, Firefox 120, Safari 17.5 or newer (`light-dark()`).

---

## 0.1.0 – First publication (Sep. 2026)

The first version published to npm, under the tag `latest`. It is the state described by
every internal entry below, up to and including `internal 0.10.0`; nothing about
exports, props or behaviour changed for the publication itself.

- **Installable from the registry:** `pnpm add @umriss-ui/core`. The German
  wording ships as `@umriss-ui/core/wording/de` (ADR-0019), the stylesheet as
  `@umriss-ui/core/styles.css`.
- **The demo is online** at <https://romanhaendler.github.io/umriss-ui/core/>.
- **The version number was reset** from the internal `0.10.0` to `0.1.0` — see
  **The count started again at publication** above.

---

## internal 0.10.0 – The seam of a button group (Sep. 2026)

Appearance only; no export, prop or behaviour moves. The number stays where it
is.

### Fixed

- **A `ButtonGroup` drew two lines at every seam instead of one.** Every button
  draws its own edge, and it draws it on all four sides. Inside the group the
  two edges that face one another land exactly where the seam already is: a line
  over the full height, running hard into the rounded outline, beside the inset
  hairline that was meant to be the only line there. Three buttons read as three
  boxes shoved together rather than as one control. The edges that face into the
  group are now cut away; the edge above and below stays, because that is where
  the outline of the group comes from, and the first and the last button keep
  their outer side, rounded corner and all.
- **Groups of `primary` or `ghost` buttons are unchanged.** The repair takes away
  the edge a button happens to have rather than drawing a new one, so a variant
  that carries no edge gains none here. Visible in the demo: the seam of the
  ghost group always looked the way the secondary group now does.
- **Keyboard focus keeps its whole ring.** It stands four pixels out, and the cut
  would have sheared it off on exactly the sides that face into the group, so
  focus lifts the cut. Hover does not need to: its edge is one pixel and would
  stand where the seam already is.

## internal 0.10.0 – The provider explains itself (Sep. 2026)

Documentation only; no export, prop or behaviour moves. The number stays where
it is.

### Fixed

- **`<UmrissProvider wording={GERMAN_WORDING}>` was never valid.** The provider
  takes `language`, and the wording sits inside it:
  `language={{ wording: GERMAN_WORDING }}`. The wrong form stood in the header of
  `src/lib/language/de.ts` — the file a reader imports the German wording from —
  and in the entry below. The README always had it right. Both are corrected.

### Added

- **Four props that land in a generated table now carry their JSDoc**:
  `UmrissProviderProps.portalTarget`, `.toast` and `.children`, and
  `LanguageOptions.formats`. They appear in a props table for the first time,
  because `UmrissProvider` has a demo page for the first time.
- **The demo has a page for the provider**, with a worked example of taking the
  German wording whole and one of overriding entries and formats singly. Where
  the register was described before, it can now be read off two pictures.

## internal 0.10.0 – One language, one scope (Sep. 2026)

Delivery report for `.scratch/english-and-umriss-ui/spec.md`. The number does not
move: nothing was ever published under it, and this is a rename rather than a
release.

### Changed

- **The package is called `@umriss-ui/core`** and its directory is
  `packages/core`. The npm scope moved from `@umriss/*` to `@umriss-ui/*`, the
  org actually secured for this library; the sibling packages are
  `@umriss-ui/table` and `@umriss-ui/charts`. Nothing was ever published under
  the old names — all three returned 404 from the registry — so there is no
  alias and no deprecation window. An import line changes from `@umriss/ui` to
  `@umriss-ui/core`, and the stylesheet from `@umriss/ui/styles.css` to
  `@umriss-ui/core/styles.css`. Nothing else about a call changes.
  **`core` means the package you install first**, not a layer everything sits
  on: `@umriss-ui/charts` depends on nothing and will keep depending on nothing
  (ADR-0016).
- **Every identifier and every document is English** (ADR-0018, which supersedes
  ADR-0015 and its carve-out that props are English while identifiers are
  German). For the twenty-one names that cross the package boundary this is a
  rename of the public surface, carried out in one commit: the wording is
  `Wording` and the formats are `Formats`, `SpracheProvider` is
  `LanguageProvider` with `useWording`, `useFormats` and `mergeLanguage`,
  `STANDARD_WORTLAUT` and `STANDARD_FORMATE` are `DEFAULT_WORDING` and
  `DEFAULT_FORMATS`, the limit model is `Limit`, `LimitSet`, `Assessment`,
  `Verdict`, `Severity`, `Side`, `assess` and `verdictWeight`, freshness is
  `Freshness`, `FreshnessAges`, `freshness`, `age`, `cadence` and `useFreshness`,
  the window arithmetic is `visibleWindow`, `scrollForRow`, `useVirtual`,
  `VirtualRows` and `VirtualOptions`, and the density hook is `useDensityFor`.
  The long prose headers that carry the design reasoning were translated, not
  shortened. Deprecated aliases were considered and rejected: they were right for
  the prop renames of ADR-0015, because there were callers; here there are none.
- **English is the default wording, German ships as a subpath** (ADR-0019).
  `DEFAULT_WORDING` is English, entry for entry, and every label the library
  draws without being told otherwise is now English. The German that used to be
  the default is unchanged — down to the thin spaces — and is exported as
  `@umriss-ui/core/wording/de`:

  ```tsx
  import { GERMAN_WORDING } from "@umriss-ui/core/wording/de";

  <UmrissProvider language={{ wording: GERMAN_WORDING }}>
  ```

  Both are typed `Wording`, so an entry added to the interface and forgotten in
  the other language is a compile error rather than a missing label on a screen.
  Semantic drift between the two cannot be caught by anything and is accepted as
  the price of shipping two. A subpath and not a second entry in the main export:
  an application that never imports it never pays for it.
- **The formats are still `de-DE`.** `DEFAULT_FORMATS` groups and separates
  numbers, dates and percentages the German way, so the default currently renders
  English words around German digits — "43 of 1.204", a date as "17.03.2026".
  This was left alone on purpose and not for lack of noticing: a locale is not a
  language, changing it moves every number, date and percentage in the library,
  and `en-GB` and `en-US` disagree about dates, so a library whose audience is
  unknown arguably should not pick either. The seam already works — the
  `UmrissProvider` takes `formats` — and ADR-0019 records the state rather than
  hiding it.

### Otherwise

The licence is MIT, and a `LICENSE` file ships in the package. No behaviour
changed anywhere in this delivery: where a rename revealed a defect it was
written down and fixed in a commit of its own, never folded into the rename.

### Changed — the values, not only the names

The first pass renamed identifiers and left the values they hold standing. A
value is read as often as the name that holds it — in the DOM, in a selector, in
a screenshot's file name — so these moved too, each with every consumer:

- **`Place` is `"top" | "right" | "bottom" | "left"`.** It was `"oben" |
  "rechts" | "unten" | "links"`, and it stands in the DOM as `data-place`. The
  wording registers translate it: the German one answers "oben" where the English
  one answers "top".
- **The limit model.** `Verdict` is `"ok" | "unknown" | "warning" | "alarm"`,
  `Severity` is `"warning" | "alarm"`, `Side` is `"upper" | "lower"`, and the
  fields are `value`, `side`, `severity`, `limits`, `target`, `verdict`, `limit`,
  `excess`, `deviation`. ADR-0006 holds this model twice, once in each package,
  so core, `@umriss-ui/charts`, the shared case table and the runtime conformance
  test moved in one commit. `data-urteil` is `data-verdict`.
- **`Freshness` is `"fresh" | "stale" | "lost"`** and its two ages are `stale`
  and `lost`. `data-aktualitaet` is `data-freshness`.
- **`useVirtual`** takes `{ rowHeight, overscan }` and gives back `from`, `to`,
  `fillerBefore`, `fillerAfter`, `count`, `showRow`, `onScroll`.
- **`DateRange` is `{ from, to }`** and a `RangePreset` carries a `range`. A
  preset's key is now its wording key (`today`, `last7Days`).
- **The dock's eight tokens** are `--u-dock-tool`, `-grip`, `-gap`, `-padding`,
  `-margin`, `-grip-travel`, `-refusal-surface`, `-refusal-duration`. Three of
  them are read back at runtime, so whoever overrides them changes from how many
  tools on a side edge the dock refuses.

### Fixed

- **Virtualisation measured no row in `@umriss-ui/table`.** `useVirtual`
  re-measures the row height on a real row; it looked for `[data-zeile]`, which
  only the tree writes — the table writes `data-row`. The row height therefore
  stayed at the starting value the caller passes, and the filler rows were sized
  against it. Both attributes are `data-row` now.

## internal 0.10.0 – What the table toolbar says (Sep. 2026)

Delivery report for `.scratch/table-filters/spec.md`: the entries of the wording
that `@umriss-ui/table` reads for its column filters. The components of this
package do not change.

### Changed

- **`resetAll` says "Reset"** instead of "Reset everything". The button now
  stands in the table toolbar beside the ratio "43 of 1.204", where "everything"
  says nothing the place does not say already; in the empty body it does the same
  thing and is therefore called the same.
- **`removeConditionNamed` no longer begins with "Filter"**: "Remove Line:
  Line 1". Beside it now stands a second button for the same condition, and both
  are built alike.

### Added

- **`editConditionNamed`**: the name of a condition that opens its filter —
  "Edit Line: Line 1, Line 2".
- **`moreValues`**: the rest of a long list within a condition — "+1".
- **The range filter of the table**: `filterFrom` and `filterTo` label its two
  fields, `rangeFromTo`, `rangeFrom` and `rangeTo` name its condition —
  "100–500", "from 100", "to 500" — and `rangeInvalid` says that "From" lies
  behind "To".

### Removed

- **`sucheBedingung`**, which had no English successor and is simply gone: the
  search no longer appears as a condition beside the field that already shows it.

## internal 0.9.0 – The table moves out (Sep. 2026)

Delivery report for `.scratch/umriss-table/issues/14-remove-table-from-ui.md`.
The table and the alarm list now stand in **`@umriss-ui/table`** (ADR-0016,
ADR-0017). There, columns are elements typed against their rows, and the table
renders its rows itself — so a reordering in the model is on the screen as well.
The new package takes `@umriss-ui/core` as a peer and reads its provider, formats
and wording; one `UmrissProvider` configures both packages.

With this number appear the two sections below it as well, which had been
unpublished until now.

### Changed

- **The table and the alarm list are no longer in this package**, and three
  entries of the wording are struck. Whoever imports or overrides them no longer
  translates after the upgrade; what went where stands under "Removed". The
  section "Where the library contradicted itself" further down appears with the
  same number and has entries of its own under "Changed".

### Removed

- **The table**: `Table`, `Th`, `Td`, `TableToolbar`, `TablePagination`,
  `TableEmpty`, `TableSkeletonRows`, `TableFilter`, `TableFilterList`,
  `TableFilterStrip`, `TableExpandButton`, `TableRowDetail`, `TableRowActions`,
  `TableVirtualBody`, `TableVirtualRow` with their props types and
  `SortDirection`, `TableActiveFilter`, `TableFilterOption`; the model
  `tableModel`, `column`, `sum` with `Column`, `SortLevel`, `TableInput`,
  `TableProjection`; the companion `useCompanion` with `Companion`,
  `CompanionOptions`, `Sort`; `asCsv`; `alsSuchparameter` and `ausSuchparametern`
  with `TableView` and `AusSuchparameternOptionen`; `useTableSelection` with
  `TableSelection`.
  **Instead** `@umriss-ui/table`. Some names exist there again, in a new shape:
  `useTable(rows, options)` gives out `Table`, `Column` and the remaining parts
  instead of taking a column field; `column` builds a preset for `Column`;
  `alsSuchparameter`, `ausSuchparametern`, `useTableSelection` and their types
  are unchanged. The export is `t.asCsv()` and the part `Export`.
- **`AlarmList` and `alarmModel`** with `acknowledge`, `countAcknowledgeable`,
  `countInWindow`, `frequencyByType`, `detectFlood`, `nextLifecycleState`,
  `isActive`, `isAcknowledged`, `isDone`, `hasReturned`, `priorityRank`,
  `PRIORITIES`, `ALARM_COLUMNS`, `alarmColumns`, `DEFAULT_ORDER` and their types.
  **Instead** the same names out of `@umriss-ui/table`; the props of the alarm
  list are called `view`, `selection`, `onAcknowledge`, `asOf` and `freshness`
  there.
- **Three entries of the wording** that only the old table read:
  `zeileAufklappen`, `zeileZuklappen`, `filterEntfernen`. `@umriss-ui/table`
  names the same buttons after the row (`expandRowNamed`, `collapseRowNamed`,
  `removeConditionNamed`). A provider that overrides the three no longer
  translates. All remaining entries of the table stay here (umriss-table 04).

### Stays

- The window arithmetic (`visibleWindow`, `scrollForRow`, `useVirtual`) and
  `useDensityFor` — the `TreeView` uses the one, every part with a density of its
  own the other, and `@umriss-ui/table` both.

## internal 0.9.0 – What the table needs from outside (Sep. 2026)

Delivery report for `.scratch/umriss-table/spec.md`, ticket 04. The table moves
to `@umriss-ui/table` (ADR-0016); what it used to read from inside is now
reachable from outside. Ticket 04 removed nothing; the table itself went with
ticket 14 (the section above).

### Added

- **The window arithmetic as an export of its own:** `visibleWindow`,
  `scrollForRow`, `useVirtual` and their types `RowWindow`, `WindowInput`,
  `RowPlacement`, `VirtualRows`, `VirtualOptions`. The arithmetic and the types
  previously came out only through the export of the table, the hook not at all;
  the `TreeView` goes on using them.
- **`useDensityFor`** – the density of a part: its own statement, otherwise the
  density expressly set on the `UmrissProvider`, otherwise its own default.
  Unlike `useDensity()` it tells "the provider says comfortable" apart from
  "nobody says anything".
- **Wording for `@umriss-ui/table`**, in a section of the directory of its own:
  `columns`, `arrangeColumns`, `columnForward`, `columnBackward`, `exportLabel`,
  `exportFileName`, `tableSearchPlaceholder`, `tableSearchLabel`,
  `sucheBedingung`, `filterColumn`, `selectRow`, `selectAllRows`,
  `expandRowNamed`, `collapseRowNamed`, `rowActions`, `rowAction`,
  `rowActionsMenu`, `cellAbsentValue`, `booleanYes`, `booleanNo`, `footerSum`,
  `footerAverage`, `entries`, `selectedCount`, `noEntries`,
  `nothingMatchesFilters`. They stand here and not in the new package, so that
  one `UmrissProvider` switches the wording of both packages with one statement.
  (`sucheBedingung` went again with 0.10.0.)

## internal 0.9.0 – Where the library contradicted itself (Sep. 2026)

Delivery report for `.scratch/library-audit/spec.md`.

### Changed

**`Modal` and `CommandPalette` report `onClose` exactly once.** Until now every
gesture — cross, escape, background — arrived twice: once out of the gesture and
once more through the native `close` event that the exit triggered at the end.
Whoever counts on the closing, logs it or shows a message now sees one. A closing
the browser itself triggers still arrives.

**`Wording.zeitraumMitZeitPlatzhalter` is gone.** It never named a placeholder
but the panel of the `DateTimeRangePicker`. In its place come two entries of
their own: `dateTimeRangePanel` for the panel and `dateTimeRangeClear` for its
clear ×, which until now shared `dateRangeClear` with the `DateRangePicker`.
Whoever overrode the old entry gets a type error and rewrites it to
`dateTimeRangePanel`.

**`Wording` has five new required fields**, because five texts stood in the
components past the directory: `filterReset` and `filterDone` (the buttons in the
`TableFilter`), `multiSelectSummary` (the "3 / 12" in the panel of the
`MultiSelect`), `columnAcknowledgement` and `columnAge` (the two columns of the
alarm model that the list does not show). Whoever overrides partially notices
nothing; whoever builds a complete `Wording` object gets type errors.

**A `Toast` with `tone="danger"` or `"warning"` announces itself as `alert`.**
Until now the shared region carried `role="status"` for every tone, and an error
was more polite there than the same error in the `Alert`. The region now has two
live areas that stand before the first message arrives — `status` for the polite
tones, `alert` for warning and error — and every message lands in the one for its
tone, by the same table as for the `Alert`. On the screen the order stays the one
the messages came in.

**`FormField required` sets `aria-required`.** The comment had always promised
it; only the asterisk was set. Now `Input`, `Select`, `Textarea`, `NumberInput`,
`Combobox`, `RadioGroup` and `Checkbox` carry it — out of the same context they
take `aria-describedby` and `aria-invalid` from. The triggers of the pickers and
of the `MultiSelect` are buttons and do not carry it: there it would not be a
permitted attribute.

**Ids that arise out of the caller's values have a different format.**
`Tab`/`TabPanel`, the options of the `RadioGroup`, the boxes of the `TreeView`
and groups as well as rows of the `CommandPalette` no longer build their ids out
of the raw value: a space in it broke `aria-labelledby`, and two trees on one
page handed out the same id. Whoever read one of these ids from outside — in a
test, say — now reads a different one; it was never promised.

**The danger `Button` writes dark on light in the dark theme.** White measured
3.68:1 on the lighter danger surface of the dark theme; the type is now
`--u-color-on-danger` and turns the polarity like the accent. In the light theme
it stays white. The accessibility check no longer tolerates the pair.

**The scrim behind the `Modal` is `--u-color-scrim`.** It had a value of its own
and dimmed in the dark theme with the light one; in the light theme it is now as
light as behind the command palette.

**`UmrissProvider dichte` takes effect.** The setting was read by nothing. Now it
sets `data-dichte` at the root and is the default for the `density` of `Table`
and `AlarmList` (`"comfortable"` means `"regular"`). A provider without `dichte`
changes nothing — the alarm list then stays compact.

**The `Textarea` shows its focus ring at `:focus-visible`**, like every field
beside it; the hover edge of `Textarea` and `RadioGroup` is that of the remaining
fields.

**A `Tooltip` inside a `Modal` is visible.** It portalled to the body and thereby
lay behind the dialog — and with it every tooltip of a `Dock` inside one. It now
takes the same rule as the `Popover`: nearest `<dialog>`, then the `portalTarget`
of the `UmrissProvider`, then the body. With a `portalTarget` in the provider it
therefore lands there outside a dialog as well, instead of at the body.

**Enter in the time field commits in the `DateTimePicker` too**, as it already
did in the `DateTimeRangePicker`.

**A row of the `CommandPalette` is chosen only with the primary button.** A
right-click had already chosen.

**`wording.presets` reaches the `DateTimeRangePicker` as well.** It built its
quick select out of the German constant and passed over an override that the
`DateRangePicker` had long been taking.

### New

**Five tokens:** `--u-color-on-danger`, `--u-color-danger-active`,
`--u-color-edge-hover`, `--u-duration-exit` and `--u-duration-exit-collapse`. The
two durations fall to zero under reduced motion; `Modal` and `Toast` read them at
runtime instead of carrying the figure a second time.

**`alarmColumns(wording)`** labels the columns of the alarm model out of a
wording, and `AlarmInput.columns` takes them. The labelling lands in the
projection's `columns` and from there in the column menu and the CSV header row.
`ALARM_COLUMNS` remains as the default labelling and is the same as
`alarmColumns(DEFAULT_WORDING)`.

### Fixed

**"Now" in the `DateTimePicker` means now.** In the second 02:30 of the clock
change it gave out the first, an hour too early.

**An instant keeps its occurrence when reopened.** `DateTimePicker` and
`DateTimeRangePicker` opened a value that was the later occurrence of a doubled
hour as the earlier one; the next "apply" then shifted it by an hour.

**An `onInput` of one's own on the `Textarea` no longer takes anything away from
it.** It was spread after the library's and replaced it; the counter and the
growing then stood still. Both now run one after the other, the caller's first.

**The comments the props table shows say what the code does.** `NumberInput`
clamps every reported value, not only on blur; the default page sizes of the
`TablePagination` are 10, 25 and 50.

## internal 0.8.0 – A strip above the surface (Sep. 2026)

Delivery report for `.scratch/floating-dock/spec.md`.

### New

**`<Dock>` – the tools of a surface, above it instead of beside it.** A strip of
characters that lies above *one* host surface and carries the actions for it. It
belongs to its host and never to the screen: two charts side by side have two
docks, and neither claims to act on the other. It is rendered into a positioned
container:

```tsx
<div style={{ position: "relative" }}>
  <MyChart />
  <Dock
    tools={[{ id: "raster", label: "Grid", icon: <GridGlyph /> }, …]}
    defaultPlace="unten"
    mode={mode}
    onUse={(id) => …}
  />
</div>
```

**Four resting places, and nothing in between.** `"oben" | "rechts" | "unten" |
"links"`, controlled (`place` / `onPlaceChange`) or uncontrolled
(`defaultPlace`, default `"unten"`). The dock is moved by its **grip**: dragging
snaps into the edge whose zone the pointer reaches, and the four arrow keys on
the grip are those same four places — absolute and not relative. Corners are not
resting places: a corner names no orientation. Why the dock *snaps* while being
dragged instead of following stands in ADR-0013; why the change of orientation is
animated by hand, in ADR-0014.

**A place without room refuses visibly.** Nine tools lie, with the tokens
shipped, as 316 × 40 and stand as 40 × 316; on a wide, flat surface the first
fits and the second does not. Such places are not offered — the zone shows the
outline the dock would have there, instead of quietly doing nothing. If the host
becomes so small that the *current* place no longer fits, the dock goes to the
next one that does and reports that through `onPlaceChange`. No overflow menu, no
shrinking, no scrolling.

The one limit of that, spoken out: if the strip fits in **neither** orientation
any more, the dock stays where it is and juts out beyond its host. There is then
no place to give way to, and the alternatives — shrink, scroll, collapse — are
one and all expressly rejected. Whoever puts a dock into a surface that can
become smaller than the strip is long had better hide it.

**The mode belongs to the caller.** `mode` names at most one tool and without a
statement is *none* — a dock whose tools simply fire has no mode, and none is
preset to the first tool either. `onUse(id)` reports every taking;
`onModeChange(id)` reports the same event narrowed to "that would be a different
mode", and whether the taken `id` is a mode at all is for the application to
decide.

**Three more characters in the set:** `GripGlyph`, `GridGlyph`, `MeasureGlyph` —
drawn according to the specification in `packages/core/docs/glyphs.md`.

**New tokens:** `--u-dock-tool`, `--u-dock-grip`, `--u-dock-gap`,
`--u-dock-padding`, `--u-dock-margin`, `--u-dock-grip-travel`. They are not merely
style: the component reads them back at runtime, because the question "does this
place fit" is a calculation over exactly these values. Whoever changes them
thereby also changes from how many tools on a side edge refuses.

**`TableToolbar` stays what it is.** It is a strip *in the flow* above a table —
it takes room instead of covering, and it does not move. Nothing about it
changes, and it is not deprecated.

## internal 0.7.0 – A window for searching (Sep. 2026)

Delivery report for `.scratch/command-palette/spec.md`.

### New

**`<CommandPalette>` – one list, one term, one window.** Controlled like the
modal (`open`, `onClose`); the opening remains the application's decision. An
item is `{ id, label, group?, icon?, weight? }`, and what is chosen is the `id` —
whether that leads to a jump or to something being executed is for the caller to
decide. Exactly that keeps **places and commands under one term** instead of
under two.

**The resting state belongs to the caller.** Without a statement the palette
shows nothing before the first character — a search field and not a menu, and
only so is the growth movement producible at all. Whoever wants something
standing there passes `restingItems`:

```tsx
<CommandPalette items={ALL} restingItems={recentlyUsed} … />
```

A **list** and not a switch, because the interesting question is not "all or
none" but "which". Whoever really wants to show everything writes
`restingItems={items}`; whoever wants to show the five most recently used can do
that too — and a `showAll` could not. With long lists, "all" is anyway exactly
the state this component abolished.

The rows stand in **your** order and without markings: without a term there is no
rank and nothing to mark. Everything else — arrow keys, enter, escape, the
pointer rule — applies unchanged.

There is **no `placeholder` prop**. Every visible text — placeholder, window
name, empty line, key hints down to the legend "Esc" — comes out of the
`Wording`. A second way to set the same text is worse than one.

Functionally it stays small, on purpose: **one** list as a prop. No sources, no
asynchrony, no preview, no "top hit", no memory. What is missing is reach — and
none of it is visible.

**The finder finds subsequences, not substrings.** `dtp` finds
`DateTimePicker`. A hit at the start of a word beats one in the middle of a word,
a contiguous run beats a scattered one, the shorter name beats the longer at
equal quality; the group name is searched along and ranks below every find in a
name. The matched characters are drawn in the accent — a find that no substring
explains has to let itself be seen to be one. The formula itself is internal;
what is promised is the **order**.

`weight` is the hook for frequency or recency: it is added to the rank last. The
library expressly keeps **no memory** for it — remembering is the application's
business.

**`useCommandPaletteShortcut(onOpen)`.** Binds ⌘K/Ctrl+K and `/`, including the
rule that every caller otherwise rediscovers through a bug report: `/` does
**not** open while the focus stands in an input, a textarea or a
`contenteditable`.

**Three new tokens, public** – so that overlays of one's own meet the palette
instead of guessing at it: `--u-radius-xl` (18px, one step above the card),
`--u-color-material` with `--u-color-material-fallback` and `--u-material-blur`
(the translucent surface with its opaque substitute colour), and
`--u-color-scrim` (the dimming behind an overlay). Both themes have values of
their own; the dark one is chosen by eye and did not come about by inverting.

The alpha of the material is a **floor**: the opaque colour beneath it carries
the legibility alone, the translucency supplies atmosphere and never contrast.
Whoever lowers the value gets a panel whose type is legible by luck. The reason
stands in `docs/adr/0012-a-translucent-material-needs-a-floor.md`. Where
`backdrop-filter` is missing or switched off, the pane falls back to the opaque
colour — quieter than intended, in every other respect right. The existing
overlays of the library do **not** move along; that is a decision of its own with
consequences of its own for the baselines.

### Changed

**`Wording` has ten new required fields** for the palette: `palettePlaceholder`,
`paletteField`, `palettePanel`, `paletteList`, `paletteNoFinds`,
`paletteFindCount`, `paletteHintMove`, `paletteHintChoose`, `paletteHintClose`,
`paletteKeyEsc`. As before: whoever overrides **partially** notices nothing;
whoever has built a complete `Wording` object gets type errors.

They are deliberately entries of **their own** and not those of the combobox. Its
`noMatches` stays where it is: the palette finds *finds*, and the word "hit" is
taken in the glossary for the point detection of the charts. Two meanings under
one grep are exactly what the directory exists against.

Nothing changes in the behaviour of existing components. Modal and palette share
the entrance and exit choreography of the native `<dialog>` internally; the
times, the escape behaviour and the background rule of the modal are unchanged,
and the shared hook is not part of the public interface.

## internal 0.6.0 – The value, the alarm and its age (Aug. 2026)

Delivery report for `.scratch/judging-values/spec.md`,
`.scratch/shopfloor-instruments/spec.md` and
`.scratch/plant-at-a-glance/spec.md`, this package's share.

### New

**The limit is a rule, not a colour.** `assess()`, `verdictWeight()` and the
types `Limit`, `LimitSet`, `Assessment`, `Verdict`, `Severity`, `Side`. A limit
is a value, a side and a severity; a target is something else and is never
violated, only missed. The assessment has **four** outcomes — `ok`, `unbekannt`,
`warnung`, `alarm` — and the fourth is the reason for the module: an absent value
must not look like a good one. No `null` return value, because that invites a
`?? "ok"` at the call site. A violation is **beyond** a limit, not on it.

The same module also stands in `@umriss-ui/charts` — written twice, on purpose,
justified in ADR-0006 and held together by a conformance test. For callers that
means: a tile and the chart beneath it never contradict each other about the same
figure, and `@umriss-ui/core` brings no canvas library along for it.

**`<Stat>` – the tile that reads its value.** Value, unit, label, optionally a
target, limits, a history and an as-of time. It gets **no `tone`**: the rule is
pulled out of the call site, and a tone prop would push it back. It has **no
trend arrow**: a direction out of two points of a noisy signal is noise with an
arrowhead. It says its verdict as a **word**, not only as a colour. Without
limits it passes no verdict at all. There is deliberately no `StatRow`: a row of
tiles is a layout problem, and `<Stat>` aligns its inside itself.

**`<AlarmList>` and `alarmModel` – the lifecycle of an alarm.** The library takes
alarms in and generates none (ADR-0009). The lifecycle state is **one field with
four values**, not two booleans — otherwise every list loses the third: came,
went, and nobody saw it. On top of that: the default order priority →
acknowledgement → time, the frequency per alarm type, flood detection, a return
threshold (dead band) and bulk acknowledgement through the known selection
helper. A flood is **marked, never suppressed**. The model composes with
`tableModel`; all previous guarantees go on holding.

**Freshness is a different axis from the verdict.** `freshness()`, `age()`,
`cadence()` and the hook `useFreshness()`. Three states out of two thresholds:
`frisch`, `alt`, `abgerissen`. **A stale value keeps its verdict** (ADR-0010) —
it does not become "unknown", because when the connection drops exactly what the
human then needs would otherwise be lost. The cadence derives from the
thresholds; a tile that goes stale after five minutes does not tick sixty times a
minute.

`Formats` gains `relative(ms)` — "vor 3 Minuten", in the coarsest unit that still
works out. (The formats are `de-DE`; see the entry at the top.)

### Changed

**`Wording` has new required fields** – some thirty, for assessment, freshness
and the alarm list. Whoever overrides the wording **partially**, as foreseen
(`<LanguageProvider wording={{ … }}>`), notices nothing of it: the statement was
and remains `Partial`. Whoever has built a complete `Wording` object themselves
gets type errors and adds the new entries — or writes
`{ ...DEFAULT_WORDING, …own }`, which is the better way anyway.

## internal 0.5.0 – Configurable, very large, checked (Aug. 2026)

### New

**Formats and wording are overridable.** `LanguageProvider`, `useFormats()`,
`useWording()`, `mergeLanguage()` as well as the defaults `DEFAULT_FORMATS` and
`DEFAULT_WORDING`. The wording is a **directory of entries**, named after what
they label — not a translation call. Whoever leaves an entry out gets the default
text, never a key name and never an empty string. At this point German was still
the only shipped language; since 0.10.0 English is the default and German ships
as `@umriss-ui/core/wording/de` (ADR-0019).

**One place to configure.** `UmrissProvider` holds exactly five things: `theme`
(`"light" | "dark" | "system"`, where "system" subscribes and takes a change at
runtime along), `dichte`, `portalTarget`, `toast` and `language`. With them
`useUmriss()`, `useDensity()`, `usePortalTarget()`, `useToastConfig()`.

**Virtualisation of very large tables.** `useTable(…, { virtual: { zeilenHoehe }
})`, `<Table virtual={…}>`, `TableVirtualBody`, `TableVirtualRow` and the pure
functions `visibleWindow` / `scrollForRow`. The sticky header and the sticky
first column stay; the keyboard reaches rows that were never rendered.

**A character set.** `CrossGlyph`, `PlusGlyph`, `MinusGlyph` – with a written-down
specification and a list of the characters that deviate from it (`packages/core/docs/glyphs.md`).
The set has grown since; what it holds today and what deviates stands in that
file, which is the actual deliverable.

`Meter` takes `label`.

### Changed

**The provider is voluntary.** Without it every component behaves **exactly as
before**. That is tested, not claimed: one component of every sort that reads
configuration at all.

**The row actions of the table are visible.** They lay at `opacity: 0.4` at rest
and thereby came to about **1.6:1** — by WCAG no longer readable text. Now `0.9`.
**That is a visible change**: whoever uses the action column sees it more clearly
at rest than before.

**`Meter` carries an accessible name.** Without a `label` it says "Fill level".
Before, the role `meter` had no name at all.

**A disabled `Tag` reports that in the accessibility tree** (`aria-disabled`), no
longer only through a CSS class.

**Virtualisation switches paging off.** Whoever sets `virtual` gets no pages:
`pageSize` and `setPage` stay without effect, and the view carries neither `page`
nor `pageSize`. Both at once would be a control that contradicts itself.

Otherwise nothing changes about the contract. All formatters give out character
for character the same as before — the checks for that were written **before** the
move — and the glyph migration is pixel-identical.

## internal 0.4.0 – Eight parts of the foundation (Aug. 2026)

The first version counted as it happened rather than reconstructed afterwards.

### New

| Export | Purpose |
|---|---|
| `Textarea` | multi-line input; `autoGrow` with `maxRows`, `showCount` |
| `RadioGroup` | one out of few, with an explanatory line per option |
| `Alert` | a message that stays — five tones, optionally dismissible |
| `Tag`, `TagGroup` | a removable label; the group navigates with arrow keys |
| `Divider` | a separating line as a layout primitive, horizontal/vertical, with a label |
| `VisuallyHidden` | text only for the screen reader; `focusable` for skip links |
| `ButtonGroup`, `SplitButton` | buttons that belong together; a main action plus variants |
| `Text`, `Heading`, `Link` | typography on the token scale |

Two peculiarities that stand out at the call: `Heading` separates outline level
from size, so that nobody picks the wrong level in order to get the right size.
And the tone of the `Alert` determines its aria role, not the caller — the two
urgent tones interrupt the screen reader, the rest do not.

### Changed

Nothing. No existing component was touched, no prop changed its meaning. This
release is purely additive.

### Otherwise

The package gets this changelog and a `prepublishOnly` step that runs the type
check and the build — a package that does not build can no longer be published by
accident. Nothing about the delivered content changes.

## internal 0.3.0 – The table as a surface, part one (Aug. 2026)

### New

| Export | What it is |
|---|---|
| `asCsv` | the filtered set as delimiter-separated text |
| `alsSuchparameter`, `ausSuchparametern` | the view as a link and back |
| `orderColumns` | column order, shared with the companion |

`Column` carries two new fields: `label` (column menu, CSV header row) and
`hideable` — `false` for columns that identify the row. `TableInput` takes
`hidden` and `order`; `TableProjection` gives the visible columns back in order,
and `columnCount` derives from that. `useTable` gains `sortRankOf`,
`toggleColumn`, `columnChoices`, `setOrder`, `initialView` and `view`.

`asCsv` returns text and triggers no download; file name and timestamp belong to
the application. Likewise the library does not write the address bar itself —
which is why the package hangs on no routing library.

### Changed

- **The sort is an ordered list of levels** instead of a single one. The model
  still accepts a single level; existing calling code stays valid and yields the
  same order. What is new is the behaviour *with* a modifier key: without it, one
  actuation replaces the list and turns up/down as before; with it, it appends,
  turns, and at the end of the cycle takes itself out again.
- **`Th` reports the modifier key to `onSort`** as a second parameter and shows
  the rank from two levels on. Whoever calls `onSort` with a one-parameter
  handler notices nothing of it.
- **Hiding does not reset the page.** Unlike search, sort and page size it does
  not change the set of rows. Hiding is pure presentation: the pipeline goes on
  working with all columns, so that a sort by a hidden column is preserved.

### Without a version of its own

Into the same period falls a rebuild of the two range pickers: the preset column,
the month pair, the calendar configuration and the trigger now lie in shared,
package-internal parts. For the caller nothing changes about it — no prop, no
commit moment, no two-click rule, no class name — which is why it gets no number
here.

## internal 0.2.0 – Popover, and the logic behind the bodies (Aug. 2026)

### New

- **`Popover`** – the one dismissible, anchored surface: portal, position,
  outside click, escape with focus return, travelling along while scrolling,
  stacking order, entrance. Eight panel modules in the package have lain on it
  since; whoever builds anchored surfaces of their own can take the same
  primitive.
- **`DateTimePicker` has `size`** – of the four pickers it was the only one
  missing it.
- **`Th` gains `column`** and passes the identifier on to `onSort`.
- The stacking order is a token scale (`--u-z-popover`, `--u-z-toast`,
  `--u-z-tooltip`) and thereby shiftable from outside. A surface inside a
  `<dialog>` portals there and no longer lies behind it.

### Changed

This release corrects behaviour that one may have arranged oneself around. The
list in full:

- **`NumberInput` reports a clamped value on every route.** Previously a key
  press gave out the unclamped value while blur and stepping gave the clamped one
  — one prop with two contracts that the caller could not tell apart. The text in
  the field still stays untouched while typing.
- **`DatePicker` "today" gives out local midnight.** The grid already did; the
  button supplied the time of day with it.
- **`DateTimePicker` "now" goes through the time-zone resolution.** It was the
  only way around it.
- **The choice between two identical wall-clock times** (the doubled hour at the
  end of summer time) **applies per day.** Previously it was reset only on
  opening.
- **Clearing while the panel is open closes it** – in all four pickers.
  Previously a panel stayed standing that was filled out of a deleted value.
- **`TablePagination` clamps internally.** Without hits it said "page 1 of 1"
  while "next" was disabled.

### Otherwise

The checkable logic of the components has since lain in modules of its own
(German number notation, the month grid, the clock change, date and time formats,
option lists, scale projection, position arithmetic, the table model). They are
not part of the public interface; all that is visible of it is that these parts
are now checked one by one.

## internal 0.1.0 – Takeover state (Aug. 2026)

The state the package came into this repository with.

What is delivered is an ESM bundle, type declarations and a stylesheet under
`@umriss-ui/core/styles.css`; `react` and `react-dom` from version 18 on are peer
dependencies. Contained are Badge, Button, Card, Checkbox, Combobox, DataViz, the
four date and time pickers, EmptyState, FormField, Input, Layout, Menu, Modal,
MultiSelect, NumberInput, Select, Skeleton, Spinner, Table, Tabs, Toast, Tooltip
and `useTableSelection`.

The number was a placeholder figure, not a statement — it stood for "delivered
once", not for a state one can update against. From 0.4.0 on, the rule above
applies.
