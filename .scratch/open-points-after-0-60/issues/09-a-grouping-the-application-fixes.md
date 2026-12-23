# A grouping the application fixes

Status: done
Origin: GitHub issue #22
Blocked by: none

A table grouped with `defaultGrouping` always gets a toolbar with the grouping's tag and its remove button, also
where the grouping is the point of the table. `groupable={false}` passes over the application's grouping as well.

## Decided

- `groupable={false}` on the `Table` keeps `defaultGrouping` and takes away what changes it. No new value: the prop
  already says that the *user* cannot group, and today the two together do nothing useful.
- The grouping then is `defaultGrouping` as it stands in the call, so an application that changes it changes the
  table. A view's `grouping` - from storage, `setView` - and `setGrouping` are passed over, as today; `setGrouping`
  says so in development. The view the table reports carries no grouping.
- Folding stays: the group headers, the hook's functions, and the column menu offers "Unfold all" and "Fold all", as
  it does for tree rows, since the tag that held them is gone.
- The same in server mode: the request carries the fixed grouping.

## Done when

- [x] The user can neither remove nor change a fixed grouping; no tag, no entry in the column menu.
- [x] With a fixed grouping and no `Toolbar` of its own the table renders no toolbar; a toolbar needed for something
      else has no tag in it.
- [x] `groupable={false}` without `defaultGrouping` is as before; so is `defaultGrouping` alone.
- [x] The prop's description, the Grouping page and its example "switched off" say when to fix a grouping and when to
      leave the choice; the example shows a fixed one. The glossary's **Grouping** where it needs it.
- [x] Looked for more of the same nearby and written under Comments: a column's own `groupable={false}` together with
      `defaultGrouping`, a folded state kept in a view, export, selection of a whole group, `ColumnMenu` and the
      other things that make a toolbar appear unasked. What is a bug of this kind is fixed here; anything else is listed.

## Comments

Looked for more of the same:

- Fixed here: a column's own `groupable={false}` made a fixed `defaultGrouping` naming it fall out. With the Table
  fixed there is no choice to keep the column out of, so it groups.
- Listed: without the Table's `groupable={false}`, `defaultGrouping` naming a `groupable={false}` column is still
  passed over silently (kept, since `defaultGrouping` alone is as before).
- Listed: in server mode an application that changes a fixed grouping keeps the folded paths in the request; they
  name groups of the old grouping.
- Listed: before the Table has rendered once, the hook's `grouping` can still be a view's; only the server request waits.
- The Grouping page says when to fix a grouping through its example; a further sentence above the examples would
  have shifted every picture on the page.
- Nothing of this kind: a folded state kept in a view (folding stays), export, selection of a whole group, and the
  other things that make a toolbar appear (search, column filters, row filters), which the application asks for.
