# Several checkboxes under one label

Status: ready-for-human
Spec: ../spec.md

A `FormField` gives its id and its name to one control. Several `Checkbox`es in it share one id, or stand in a `FormFieldBoundary` with
a `role="group"` named by hand, as the demo now does. A `CheckboxGroup` would take the label, the hint and the error for all of them.

- [ ] Decide whether core gets the component (additive), and whether it holds the values or only the frame.
