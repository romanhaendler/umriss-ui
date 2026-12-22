# A row with a page of its own is a link

Status: accepted, amends ADR-0071
Date:   2026-12

In a list whose rows each have a page, the whole row should be the target, and
it should be a real link: opened in a new tab, copied, and heard as a link.
`onCurrentRowChange` (ADR-0071) has no address.

**`Table` takes `rowHref(row)`, and the row header's content is rendered inside
an `<a href>`.** One tab stop per row, named by the row; in grid mode the link is
a control of its cell like any other. A click elsewhere in the row, outside its
controls and not ending a text selection, is dispatched on that link with its
modifier keys, so a router's handler on the link sees them. The middle button
opens the address in a new tab; so does the table for Ctrl, Cmd or Shift when no
handler takes the click, since WebKit follows a dispatched click in place. `undefined`
leaves a plain row. A row with an address does not report to
`onCurrentRowChange`. `renderRowLink` hands the link to a client-side router.

## Considered Options

- **A link stretched over the whole row.** Rejected: the text under it could not
  be selected.
- **`onRowClick`.** Rejected, as in ADR-0071: mouse-only, and no address.
