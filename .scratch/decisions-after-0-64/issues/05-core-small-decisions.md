# Core: small decisions

Status: ready-for-agent

- `Popover`: `closeOnTabOut` is the default; Tab past the last control closes the panel.
- `Checkbox`: at `sm`, from its own prop or its surroundings, the label takes the small type size.
- `readOnly` leaves the types of `Checkbox`, `Switch`, `Slider` and `Select`, which ignore it as HTML does.
- `ConfirmDialog` has the role `alertdialog`.
- Typed dates: "1 Feb 2026" and "1. Februar 2026" are read.
- Empty and loading states have one look across table, charts, alarms and schedule.
