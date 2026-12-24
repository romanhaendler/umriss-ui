# Behaviour that no test holds yet

Status: ready-for-agent
Spec: ../spec.md

Faults put into the source on purpose, which no test noticed:

- [x] Schedule: crossing a folded group during a drag does not open it at once; a drop from outside keeps the browser from opening what was dropped.
- [ ] Table: a late failed answer for a tree branch folded and opened again changes nothing.
- [x] Popover: `maxHeight`, in a browser.
