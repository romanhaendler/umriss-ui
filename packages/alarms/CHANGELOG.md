# Changes to `@umriss-ui/alarms`

This document describes what changes for **callers** of the package: exports,
props, behaviour.

**The numbers.** The middle digit rises when something is added; the last one
when something is repaired. The seven packages are released in step, and a rename
keeps its old name for one further minor, with a warning, before the minor after
it removes the name ([the upgrade promise, ADR-0066](../../docs/adr/0066-one-number-peers-over-the-minor-a-rename-lives-one-minor.md)).
**Whatever changes existing behaviour stands under a heading "Changed" of its
own**, no matter which digit rose, with a `Migration:` line.

Alarms joins the other six packages' one number at its first version.

## 0.65.1 – Released in step with charts (Dec. 2026)

No change of its own; the number moves with charts, whose clicks right after new rows are no longer lost.

## 0.65.0 – An alarm list on its way (Dec. 2026)

### Added

- **`AlarmList` takes `loading`:** before the first answer placeholder rows stand and neither quiet nor a count is claimed; rows already shown stay and dim.

### Changed

- **"No alarms" is one small, quiet line,** as in table, charts and schedule.
  - Migration: Nothing.
- **The bulk acknowledgement asks in an `alertdialog`.**
  - Migration: A test that finds the question with `getByRole("dialog")` looks for `"alertdialog"`.

## 0.64.0 – Nothing unseen acknowledged, no false all-clear (Dec. 2026)

### Changed

- **Under a filter the list's number is that of the whole list and says that it is filtered,** and the empty text names the filter. The projection carries `unfiltered`.
  - Migration: A test that reads the number inside the live region finds it beside the region now.
- **After an acknowledgement from the banner, Enter and Space do nothing for 500 ms,** so that the alarm that moved up is not taken unseen. The second click of a double click and a held key acknowledge nothing either.
  - Migration: Nothing, unless a test presses the key twice at once.
- **Counts read "3 active unacknowledged alarms"** in the list, the banner and under a filter.
  - Migration: A test that reads the old sentence takes the new one.
- **"Raised" shows the time alone on the as-of day,** and durations count days.
  - Migration: A test that reads the date in the column expects the time.
- **In a pane too low for them the list keeps its head and three whole rows,** and what holds it scrolls.
  - Migration: Give a pane that must not scroll room for three rows, the bar and the pager, or pass `maxHeight`.
- **The state column takes the width of its longest state,** the actions of list and banner stand together at the end of their line, and the pale phase of a flashing priority mark is half as strong, its number readable.
  - Migration: Nothing; screenshots of both change.

### Fixed

- **Without a connection no "0 active alarms" is claimed.** A disconnected, empty banner says it once.
- **"Acknowledge" with nothing unacknowledged in view says so,** and the shelve panel closes when its alarms are gone.
- **After an action the focus goes to the next control of the list or the banner,** not to the page; where the application refused or answered late, the list takes no focus later. A held Tab or arrow key no longer stops at Acknowledge.
- **A screen reader hears which alarm the banner's Acknowledge is for** and what stands there afterwards, and the new count at once after an action in the list.
- **The page below the banner no longer moves** when the first alarm arrives or the last is acknowledged.
- **At large type on a narrow place the banner wraps inside its frame:** name, time, marks and buttons.
- **A long alarm name ends in an ellipsis with a tip and keeps its badges;** the texts of a row stand on one line. The first long press on a cut name shows it.
- **Pressing "Shelve" again closes its panel** instead of wiping the reason, and Tab past it closes it.
- **On paper** the list shows every column, the priority shapes and whole names, its title goes with the first rows, and nothing is printed over its last alarms.
- **Counts are grouped,** and forced colours keep the lifecycle edge of a row.

## 0.63.0 – Released in step (Dec. 2026)

No change of its own.

## 0.62.0 – A list under your own title (Dec. 2026)

### Added

- **`AlarmList` takes `hideHeading`,** for a list under a title of its own; the grid keeps its name.
- **`Flood.windowMs`:** the window of the rule that found the flood.
- **Development says so** where `AlarmList` is given `onSnooze` or `onUnsnooze` without a `selection`: it shows no button then. The README shows the smallest list that acknowledges.

### Fixed

- **The banner reads an alarm out again** when it comes back from a shelve.
- **A flood found over more than ten minutes, with nothing raised in the last ten,** no longer says "0 in 10 min" but its own count over its own window.
- **The list's live region follows a view whose as-of time runs backwards,** as in a replay.
- **An alarm raised after the as-of time,** by a source clock ahead, shows a duration of 0, not the distance into the future.
- **An alarm added to a list of thousands** is drawn in about half the time.
- **The documentation of `nextLifecycleState` says to pass `lifecycleAt(alarm, now)`:** with the stored state, "resolved" after an ended shelve removed the alarm unseen.

## 0.61.0 – Released in step (Dec. 2026)

No change of its own.

## 0.60.0 – A time of day stands alone only on its own day (Dec. 2026)

The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

### Fixed

- **`AlarmBanner` dates an alarm raised on another day than the view's `asOf`,** on the banner and in the spoken alert; a days-old alarm read as if it were from today.
- **"Shelved until" judges the day in the formats' time zone,** not in the reader's.

## 0.59.0 – Released in step with charts, the table and the schedule (Dec. 2026)

No change of its own; the number moves with charts, whose bars grow along x and take a colour per row, the table, whose rows lead to a page, and the schedule, whose axis goes on to months and years. The names deprecated in 0.58.0 still work, with their warning; 1.0.0 removes them.

## 0.58.3 – Released in step with core and the table (Dec. 2026)

No change of its own; the number moves with core, whose popovers leave the page where it is when they open again and whose lists show their options whole.

## 0.58.2 – Released in step with the table (Dec. 2026)

No change of its own; the number moves with the table, where a search that leaves few rows on a paged table no longer leaves a scrollbar over blank surface.

## 0.58.1 – `API.md` gives functions their signatures (Nov. 2026)

### Added

- **`API.md` prints every function's signature and the members of every record type with their types** (a closing section "Types in full"), so that a caller reads what a function takes and what a record's fields are without opening the source.

## 0.58.0 – The candidate for 1.0: `ages`, and the model is experimental (Nov. 2026)

This is the last minor before `1.0.0`, and the surface is frozen with it. Every old name below works for this minor, warns once in development, and is removed in `1.0.0`; nothing else will differ between the two.

### Added

- **`AlarmInput`'s `asOf` takes a `Date` as well as milliseconds.**

### Changed

- **`freshness` on `AlarmList` and `AlarmBanner` is `ages`.**
  - Migration: Pass `ages`; `freshness` works for this minor with a warning and is removed in 1.0.0.
- **`alarmModel`, `AlarmProjection`, `alarmColumns`, `ALARM_COLUMNS` and `DEFAULT_ORDER` are experimental.**
  - Migration: Nothing now; they may change in a minor.

## 0.57.0 – `lifecycleAt` is exported; the banner draws its border (Nov. 2026)

### Added

- **`lifecycleAt`** is exported, as the changelog of 0.47.0 says.
- **`returnBand.limit` of an `AlarmType` is optional:** nothing reads it.
- **`API.md` lists the whole surface:** the members of a union beside its name. What is marked `@experimental` will stand under a heading of its own, and a deprecated member last in its table.

### Changed

- **The package names Node 22 in `engines` and peers `react` and `react-dom` as `^19`** (was `>=19`), so that a later React is not promised before it has run (ADR-0083).
  - Migration: nothing on Node 22 and React 19.

### Fixed

- **`AlarmBanner` draws its border:** it read a token that does not exist, so none was drawn; it is the hairline the list's frame has, and the banner is two pixels taller for it.
- **The browser floors are the ones the source needs: Chrome 125, Firefox 121, Safari 17.5.** The documents named Chrome 123 and Firefox 120, though `round()` and `:has()` were in use; nothing changes in a browser. A test now derives the three numbers from the source. A build that pins `cssTarget` or `browserslist` to `chrome123` or `firefox120` raises them to `chrome125` and `firefox121`.
- **`API.md` states `PriorityMark`'s default availability** and no longer prints a default for `snoozeDurations` that is none.

## 0.56.0 – Released in step with the table (Nov. 2026)

No change of its own; the number moves with the table, whose columns now take `align` and stand at the start, centred or at the end.

## 0.55.1 – Released in step with the table (Nov. 2026)

No change of its own; the number moves with the table, whose heads now stand whole and line up with their columns in every sort state.

## 0.55.0 – Released in step with core (Nov. 2026)

No change of its own; the number moves with core, which adds `ColorPicker` and makes its dark theme lighter.

## 0.54.0 – A snooze that cannot end, durations rounded to the minute (Nov. 2026)

### Changed

- **`countAcknowledgeable` requires the as-of time,** so it always agrees with `acknowledge`.
  - Migration: pass the as-of time as the third argument of `countAcknowledgeable(alarms, ids, asOf)`; the old default of `-Infinity` is gone.
- **A duration in the alarm list rounds to the whole minute** like the schedule and the range picker.
  - Migration: a test that read "1 hr 29 min" for 1 h 29 min 40 s reads "1 hr 30 min".

### Fixed

- **A snoozed alarm whose end is missing or not a number** comes back into service and is counted by the banner instead of staying hidden or blanking the list.

## 0.53.0 – Released in step with core (Nov. 2026)

No change of its own; the number moves with core, which removes a field's deprecated `onChange(value)` (ADR-0081).

## 0.52.0 – The priority first, the list printed (Oct. 2026)

### Added

- **Print**: the alarm list prints without the buttons of its bar. `API.md` ships in the package.

### Changed

- **The Priority column comes first**, so at 375 px the priority of every alarm row is in view without scrolling sideways; the snooze dialog and the controls use core's `onValueChange` and `onCheckedChange`.
  - Migration: a test that read the first cell of a row as the alarm's text reads the priority; nothing changes for the handlers.

## 0.51.0 – A page is what its frame holds: a table fills its pane, the pager says the range (Oct. 2026)

### Changed

- **`AlarmList` in a pane of definite height fills it and pages** with as many whole rows as fit, instead of showing every row, so new alarms do not roll the list away under the operator; the page is not re-cut while focus is in the rows. With `maxHeight` it scrolls virtually and in flow it shows every row, as before.
  - Migration: pass `maxHeight` for the virtual scrolling list, or put the list in a flowing parent.

## 0.50.0 – Straightened: dialogs focus without React's internals, tables work per change, the edges 0.49.0 left (Oct. 2026)

No change a caller sees; the number moves with the other packages (ADR-0066). The list's state and duration cells are styled apart, so a change to one can no longer move the other.

## 0.49.0 – The second shakedown: lists that shrink, a flood that scrolls, five things the table lacked (Oct. 2026)

### Changed

- **AlarmList's `aria-label` and `aria-labelledby` name its grid**, not the role-less root; two lists on one screen read their own names, and the wording's "Alarms" stays the default.
  - Migration: nothing to change in an application; a test that read the name off the root reads it from the grid (role "grid").
- **Under `touch-scale.css` Acknowledge, Shelve and Unshelve are 44 px** with core's `sm` controls.
  - Migration: to keep them at 26 px under the opt-in, set `--u-control-height-sm` after the import (see core's changelog).

### Fixed

- **An AlarmList with a `maxHeight` renders only the rows in view**: a flood of thousands of standing alarms no longer costs seconds and 100,000 nodes; Shift+A and S still reach the whole list. Without a `maxHeight` every row is rendered, as before.
- **A lifecycle state wider than its cell** ends in an ellipsis with the full text as its title.
- **The AlarmBanner's time** no longer wraps its "AM" at 375 px.
- **README links resolve on npm**: links to files the package does not ship point to the repository on GitHub.

## 0.48.0 – Released in step with core (Oct. 2026)

No change of its own; the number moves with core's touch scale, now an opt-in (ADR-0079): a `md` control of core stays 32 px under a finger unless the application imports `@umriss-ui/core/touch-scale.css`.

## 0.47.1 – Released in step with the table (Oct. 2026)

No change of its own; the number moves with the table's repaired exports.

## 0.47.0 – Alarm management: a model, a list and a banner (Oct. 2026)

### Added

- **`alarmModel`**, the lifecycle of the application's alarms as a pure view: four priorities (`critical`, `high`, `medium`, `low`), acknowledgement, shelving with the plant's reasons, suppression by design and out of service, flood and chatter. `Alarm.group` and `Alarm.sequence` give the first-out alarm of each group (`AlarmRow.firstOut`), `Flood.first` the earliest of a flood, `AlarmProjection.rate` the alarms raised in the ten minutes before the as-of time and `unacknowledgedByPriority` the count per priority. `acknowledge`, `lifecycleAt` and `countAcknowledgeable` are the transitions and counts the application applies; the package generates no alarm.
- **`AlarmList`**, a grid with one tab stop, worst first: `PriorityMark`, "First out" and "First in flood" badges, the Raised column to the second, `maxHeight` for a scroll area, a ref on its root, and `snoozeReasons` (with `snoozeReason="required"` one reason must be given). A acknowledges the focused alarm, Shift+A asks to acknowledge the selection or, without one, the rows in view, S opens the shelve panel. A shelved alarm still in alarm shows "Shelved until 14:05". The live region changes at most once per two seconds of the view's as-of time and says a count of 0 when no row is shown. The flood mark reads "Alarm flood: 40 in 10 min".
- **`AlarmBanner`**: the worst active, unacknowledged alarm in service with its mark, label and time, the count per priority, "n more", the flood and the freshness; `onAcknowledge`, `onOpen` and `onAnnunciate` (`new` with the highest priority, `cleared`), the cue for the application's horn. Its alert text carries the alarm's raised time, so a second arrival of the same type is spoken again; a consumer's `aria-label` is kept.
- **The demo** on port 4179: example pages and the scenario "Work through the alerts". What the package follows of ISA-18.2 and where it departs stands in `docs/standards.md`; no conformance is claimed.
