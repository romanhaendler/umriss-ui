/* The palette's six series are told apart: every pair at least 10 apart under normal colour vision's three
   dichromacies, and each 3:1 on its ground.

   Sources: the difference is CIEDE2000 (Sharma, Wu, Dalal 2005, "The CIEDE2000 color-difference formula"), on
   CIELAB under D65; the dichromacies are the severity-1.0 matrices of Machado, Oliveira and Fernandes 2009,
   "A physiologically-based model for simulation of color vision deficiency", applied to linear sRGB; the
   contrast is WCAG 2.1's. */

import { describe, expect, it } from "vitest";
import CHARTS_CSS from "../src/styles/charts.css?raw";
import TOKENS_CSS from "../../core/src/styles/tokens.css?raw";
import CORE_README from "../../core/README.md?raw";
import { limitColor } from "../src/sceneColors";
import { FALLBACK_THEME } from "../src/theme";

type Triple = [number, number, number];
type Scheme = "light" | "dark";
const SCHEMES: Scheme[] = ["light", "dark"];

const VISION: Record<string, Triple[]> = {
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const NORMAL: Triple[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

const linear = (hex: string): Triple =>
  [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Triple;

const luminance = (hex: string) => {
  const [r, g, b] = linear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

function seen(hex: string, matrix: Triple[]): Triple {
  const rgb = linear(hex);
  const [r, g, b] = matrix.map((row) => Math.min(1, Math.max(0, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]))) as Triple;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function difference([L1, a1, b1]: Triple, [L2, a2, b2]: Triple): number {
  const rad = Math.PI / 180;
  const pow7 = (c: number) => Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7));
  const G = 0.5 * (1 - pow7((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2));
  const [p1, p2] = [a1 * (1 + G), a2 * (1 + G)];
  const [C1, C2] = [Math.hypot(p1, b1), Math.hypot(p2, b2)];
  const hue = (a: number, b: number) => (Math.atan2(b, a) / rad + 360) % 360;
  const [h1, h2] = [hue(p1, b1), hue(p2, b2)];
  let dh = C1 * C2 === 0 ? 0 : h2 - h1;
  if (dh > 180) dh -= 360;
  else if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * rad);
  const L = (L1 + L2) / 2;
  const C = (C1 + C2) / 2;
  let h = h1 + h2;
  if (C1 * C2 !== 0) h = Math.abs(h1 - h2) <= 180 ? h / 2 : (h < 360 ? h + 360 : h - 360) / 2;
  const T =
    1 - 0.17 * Math.cos((h - 30) * rad) + 0.24 * Math.cos(2 * h * rad) + 0.32 * Math.cos((3 * h + 6) * rad) - 0.2 * Math.cos((4 * h - 63) * rad);
  const RT = -Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad) * 2 * pow7(C);
  const l = (L2 - L1) / (1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2));
  const c = (C2 - C1) / (1 + 0.045 * C);
  const k = dH / (1 + 0.015 * C * T);
  return Math.sqrt(l * l + c * c + k * k + RT * c * k);
}

/* One scheme's value of a `light-dark()` pair, or the value that holds in both. */
function side(value: string, scheme: Scheme): string {
  const pair = /light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)/i.exec(value);
  const hex = pair ? pair[scheme === "light" ? 1 : 2] : /#[0-9a-f]{6}/i.exec(value)?.[0];
  if (!hex) throw new Error(`no colour in ${value}`);
  return hex.toLowerCase();
}

function declared(css: string, token: string, scheme: Scheme): string {
  const value = new RegExp(`${token}:\\s*([^;]+);`).exec(css);
  if (!value) throw new Error(`${token} is not declared`);
  return side(value[1]!, scheme);
}

const SERIES = [1, 2, 3, 4, 5, 6];
const PALETTES: [string, (scheme: Scheme) => string[]][] = [
  ["the charts' own palette", (scheme) => SERIES.map((n) => declared(CHARTS_CSS, `--uc-series-${n}`, scheme))],
  ["the brand file of core's README", (scheme) => SERIES.map((n) => declared(CORE_README, `--u-chart-${n}`, scheme))],
];

/* The grounds a chart stands on: a card, the page behind it, and a raised surface. */
const grounds = (scheme: Scheme) => ["--u-color-surface", "--u-color-bg", "--u-color-surface-raised"].map((t) => declared(TOKENS_CSS, t, scheme));

describe("The series colours", () => {
  it("are measured with CIEDE2000 as its reference data has it", () => {
    expect(difference([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 4);
    expect(difference([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 4);
  });

  for (const [name, palette] of PALETTES) {
    for (const scheme of SCHEMES) {
      it(`${name}, ${scheme}: every pair is at least 10 apart in every vision`, () => {
        const close: string[] = [];
        for (const [vision, matrix] of Object.entries({ "normal vision": NORMAL, ...VISION })) {
          const lab = palette(scheme).map((hex) => seen(hex, matrix));
          for (let i = 0; i < lab.length; i++) {
            for (let j = i + 1; j < lab.length; j++) {
              const d = difference(lab[i]!, lab[j]!);
              if (d < 10) close.push(`${vision}: series ${i + 1} and ${j + 1} are ${d.toFixed(1)} apart`);
            }
          }
        }
        expect(close).toEqual([]);
      });

      it(`${name}, ${scheme}: each is 3:1 on every ground`, () => {
        const faint = palette(scheme).flatMap((hex, i) =>
          grounds(scheme)
            .filter((ground) => contrast(hex, ground) < 3)
            .map((ground) => `series ${i + 1} is ${contrast(hex, ground).toFixed(2)}:1 on ${ground}`),
        );
        expect(faint).toEqual([]);
      });
    }
  }

  /* A series must not read as a limit. The floors are the distances of the palette's nearest series to the alarm
     and the warning colour: a pink to the alarm, an orange to the warning. */
  it.each([
    ["light", 18, 19],
    ["dark", 18, 15],
  ] as const)("keep %s series apart from the alarm and the warning", (scheme, toAlarm, toWarning) => {
    for (const [token, floor] of [["--u-color-danger", toAlarm], ["--u-color-warning", toWarning]] as const) {
      const verdict = seen(declared(TOKENS_CSS, token, scheme), NORMAL);
      for (const hex of PALETTES[0]![1](scheme)) expect(difference(seen(hex, NORMAL), verdict), `${hex} to ${token}`).toBeGreaterThan(floor);
    }
  });

  it("fall back to the light values where no stylesheet is read", () => {
    expect(FALLBACK_THEME.series).toEqual(PALETTES[0]![1]("light"));
  });
});

/* Neutral (ADR-0008), and seen: the grid's faintness is for the grid and the zone lines. */
describe("A control limit", () => {
  it.each(SCHEMES)("is 3:1 on every ground in %s", (scheme) => {
    const muted = declared(TOKENS_CSS, "--u-color-text-muted", scheme);
    const theme = { ...FALLBACK_THEME, colorText: muted };
    const colour = limitColor(null!, { kind: "line", role: "control", value: 0, severity: "alarm", orientation: "y", inExtent: true }, theme);
    expect(colour).toBe(muted);
    for (const ground of grounds(scheme)) expect(contrast(colour, ground)).toBeGreaterThanOrEqual(3);
  });
});
