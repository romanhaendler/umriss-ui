# A new lane beside memoised ones stands where it is declared

Status: ready-for-human
Spec: ../spec.md

A `Lane` added in the middle takes its place in the order of the JSX because its siblings render with it. Siblings that a
`React.memo` wrapper keeps from rendering are not heard, and the new lane goes to the end.

- [ ] Decide: document it, or read the order in another way (an `order` prop, markers in the DOM).
