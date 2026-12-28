# Chart colours that are told apart

Status: ready-for-agent
Blocked by: none

Decided by the user: new tones. Deuteranopia, simulated, delta E: series 1 and 5 (blue, violet) 1.7, 2 and 3
(pink, green) 2.9; tritanopia 3 and 6 (green, cyan) 7.8.

- `--uc-series-1` to `-6` (light and dark) and core's `--u-chart-*` where they name the same colours.
- Every pair at least 10 apart under deuteranopia, protanopia and tritanopia, and each 3 : 1 on its ground. A test computes it.
- `encoding="marks"` stays on request. A caller's own `--u-chart-*` go on winning.
