# The demo shell's slow tests

Status: done
Spec: ../spec.md
Blocked by: none

Spec: section 6. `propsReader` (32 s in CI), `llmsGuard` (29 s).

- [x] Work repeated per test is done once per file; assertions unchanged. Times before and after, and the fault put in to prove each, under Comments.

## Comments

The profile: all the time is the compiler's. Every test built a program of its own, and parsing `lib.d.ts`,
React's types and the package sources anew (about half), binding them and the garbage that leaves was most of
it. The repeated work sits in the tool, so `tooling/program.ts` now shares parsed files between the programs
of a run. Test assertions are unchanged.

Seconds wall clock, three runs each, before and after taken in turn on a busy machine (load 10-35):

| | before | after |
| --- | --- | --- |
| `propsReader.test.ts` | 18.9, 27.7, 32.2 | 6.7, 7.5, 4.6 |
| `llmsGuard.test.ts` | 22.1, 24.1, 27.0 | 13.2, 15.7, 9.3 |
| `pnpm check:site` | 32.5, 45.7, 39.4 | 22.9, 40.0, 24.0 |

Same output: the seven packages' `demo/.generated`, `API.md`, what the reader returns and what `renderLlms`
returns compared with `diff -r` before and after (238 files), no difference.

Faults, the same before and after: `readProps` returning no gaps fails "reports a prop without JSDoc";
the prerendered API section cut by one character in `llms.ts` fails the guard for all seven packages.
