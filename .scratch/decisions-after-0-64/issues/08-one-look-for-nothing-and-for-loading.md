# One look for "nothing here" and for "loading"

Status: ready-for-agent
Blocked by: 01, 02, 04, 06

Today: charts write small grey text, the table a bold EmptyState, the alarm list regular grey, the schedule nothing.

- Nothing here: one line in the middle of the area, small type, regular weight, the secondary text colour. A table's
  `emptyText` given as a node of the caller's own stays the caller's.
- Loading with nothing to show yet: placeholders in the shape of the content (rows, lanes, bars); loading over data
  that stand: the data stay and dim alike in all four.
- `@umriss-ui/charts` depends on nothing: it repeats the rule through its tokens.
