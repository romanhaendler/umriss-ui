# The tarball that was checked is the one that is published

Status: done
Spec: ../spec.md

`check:dist` checks the built folders; the `pack` job packs afterwards. A file that only packing leaves out or changes would pass.

- [x] `check:dist` (entries, types, stylesheets, the packed contents) runs over the tarballs the `publish` job uploads.
- [x] A package with a file missing from `files` fails before the approval is asked for.
