# Horizontal bars are bars whose y axis reads their place

Status: accepted, amends ADR-0048
Date:   2026-12

ADR-0059 names horizontal bars as the first kind to come. Its five points:

1. **The question.** "Which of these named things has the most, and how far
   ahead is it?"
2. **The nearest kind** is the upright `Bar`. Long names do not fit under more
   than a few bars, so answering with it costs the names; a `Table` with a
   `Meter` per row has no shared axis, no ticks, no limit line and no stack.
3. **Nothing is drawn that was not measured.** A bar is the row's value from its
   foot, as before.
4. **Keyboard and screen reader.** One tab stop (ADR-0030): down and up walk the
   rows, left and right change the series. Announcement and data table read as
   for upright bars.
5. **Affine axes** (ADR-0001): the same two, with their screen directions
   exchanged.

**Where the y axis says `value`, the rows are read along y and the bars grow
along x.** No new component and no prop: the place is read where it stands.

```tsx
<Chart data={ROWS} aria-label="Views per page">
  <YAxis value="page" />
  <XAxis />
  <Bar value="views" />
</Chart>
```

Inside, a series keeps its place channel and its value channels, so stacking,
`normalize`, `baseline`, groups, categories, the walk and the table do not
change. One function turns the roles (`roles.ts`); only what turns values into
pixels and back knows the direction.

## Categories on y, beside ADR-0052

ADR-0052 gives a y axis categories where a `Matrix` reads its rows or a
`StateBand` names its lane: there the categories say where a series is drawn,
and the x axis still reads the place. With `value` on the y axis the y axis *is*
the place, and its categories follow the x axis' rules - read from the rows of
every series on it, in their order, `categories` and `categoryLabel` included.
In both readings the first stands at the top. The names stand unrotated in a
band as wide as the longest, cut with an ellipsis at 40 % of the chart's width.

## Consequences

- Only `Bar` is drawn on such a chart. Another kind is named in development and
  left out; `zoomable` and `onRange` do not apply there.
- `value` on an x and on a y axis of one chart is an error.
- `XAxis`' `value` is optional in the type, since the x axis of such a chart has
  none; a chart where no axis says `value` is warned in development.
- A `LimitLine` or `LimitBand` keeps its `orientation`: the axis one sees. It
  stretches no category axis; one outside the categories is named in
  development.

## Considered Options

- **A `horizontal` prop** would say a second time what the place of `value`
  already says, and the two could disagree.
- **A `BarRow` kind of its own** would repeat stacking, grouping, hit, walk and
  table for a mark that is a bar.
- **A rotated canvas** would turn the drawing but neither the names, the
  tooltip's place nor the pointer.
