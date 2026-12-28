import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { Difference, Given, Product, Quotient, Ref, Sum } from "../src";
import { evaluate } from "../src/evaluate";
import { readCalculation } from "../src/model";
import { oee } from "./oee";

function run(children: ReactNode) {
  const model = readCalculation(children);
  const results = evaluate(model);
  const byLabel = (label: string) =>
    results.get([...model.quantities.values()].find((q) => q.label === label)!.key)!;
  return { result: results.get(model.result)!, byLabel };
}

const three = (A: typeof Sum) => (
  <A label="R">
    <Given label="a" value={20} />
    <Given label="b" value={5} />
    <Given label="c" value={3} />
  </A>
);

describe("Evaluation", () => {
  it("computes each operator, in operand order", () => {
    expect(run(three(Sum)).result.value).toBe(28);
    expect(run(three(Difference)).result.value).toBe(12);
    expect(run(three(Product)).result.value).toBe(300);
    expect(
      run(
        <Quotient label="R">
          <Given label="a" value={20} />
          <Given label="b" value={5} />
        </Quotient>,
      ).result.value,
    ).toBe(4);
  });

  it("computes the OEE numbers in full precision and shows them rounded", () => {
    const { result, byLabel } = run(oee());
    expect(byLabel("Run time").value).toBe(412);
    expect(byLabel("Availability").value).toBeCloseTo(412 / 450, 12);
    expect(byLabel("Availability").shown).toBe(91.6);
    expect(byLabel("Performance").value).toBeCloseTo(384 / 412, 12);
    expect(byLabel("Quality").value).toBeCloseTo(461 / 480, 12);
    expect(result.value).toBeCloseTo((384 / 450) * (461 / 480), 12);
    expect(result.shown).toBe(82);
    expect(result.approximate).toBe(false);
  });

  it("makes every dependent quantity absent, naming the given at the root", () => {
    const { result, byLabel } = run(oee({ downtime: null }));
    const missing = { kind: "missing", label: "Downtime" };
    for (const label of ["Downtime", "Run time", "Availability", "Performance", "OEE"]) {
      expect(byLabel(label), label).toMatchObject({ value: null, shown: null, absence: missing, verdict: "unknown" });
    }
    expect(byLabel("Quality").value).not.toBeNull();
    expect(result.assessment?.verdict).toBe("unknown");
  });

  it("makes a quotient by zero absent with its own reason", () => {
    const { result } = run(
      <Sum label="R">
        <Given label="a" value={1} />
        <Quotient label="q">
          <Given label="n" value={3} />
          <Given label="Hours run" value={0} />
        </Quotient>
      </Sum>,
    );
    expect(result).toMatchObject({ value: null, absence: { kind: "zero", label: "Hours run" } });
  });

  it("sets the approximation mark only where the shown operands miss the shown result", () => {
    const third = (key: string) => (
      <Quotient key={key} label={`t${key}`}>
        <Given label="one" value={1} />
        <Given label="three" value={3} />
      </Quotient>
    );
    const sum = run(<Sum label="R">{["1", "2", "3"].map(third)}</Sum>);
    expect(sum.result.shown).toBe(1);
    expect(sum.result.approximate).toBe(true);
    expect(sum.byLabel("t1").approximate).toBe(false);
  });

  it("assesses against target and limits, and carries the worst verdict up", () => {
    const { result, byLabel } = run(
      <Sum label="R" target={10}>
        <Product label="P" limits={[{ value: 5, side: "upper", severity: "alarm" }]}>
          <Given label="a" value={2} limits={[{ value: 1, side: "upper", severity: "warning" }]} />
          <Given label="b" value={3} />
        </Product>
        <Given label="c" value={1} />
      </Sum>,
    );
    expect(byLabel("a").verdict).toBe("warning");
    expect(byLabel("P")).toMatchObject({ verdict: "alarm", worst: "warning" });
    expect(result).toMatchObject({ verdict: undefined, worst: "alarm" });
    expect(result.assessment).toEqual({ verdict: "ok", deviation: -3 });
  });

  it("says no OK for a line that misses its target on the side its limits guard", () => {
    const floor = [{ value: 1, side: "lower", severity: "alarm" }] as const;
    const ceiling = [{ value: 20, side: "upper", severity: "alarm" }] as const;
    const at = (target: number, limits: typeof floor | typeof ceiling) =>
      run(
        <Sum label="R" target={target} limits={limits}>
          <Given label="a" value={10} />
        </Sum>,
      ).result.verdict;
    expect(at(12, floor)).toBeUndefined();
    expect(at(8, floor)).toBe("ok");
    expect(at(8, ceiling)).toBeUndefined();
    expect(at(12, ceiling)).toBe("ok");
    expect(at(10, floor)).toBe("ok");
  });

  it("keeps the OK where limits guard both sides: the target is a nominal value there", () => {
    const band = [
      { value: 18, side: "lower", severity: "alarm" },
      { value: 22, side: "upper", severity: "alarm" },
    ] as const;
    for (const value of [19.9, 20.1]) {
      const { result } = run(
        <Sum label="R" target={20} limits={band}>
          <Given label="a" value={value} />
        </Sum>,
      );
      expect(result.verdict).toBe("ok");
    }
  });

  it("keeps the verdict of a broken limit beside a missed target", () => {
    const { result } = run(
      <Sum label="R" target={12} limits={[{ value: 11, side: "lower", severity: "warning" }]}>
        <Given label="a" value={10} />
      </Sum>,
    );
    expect(result.verdict).toBe("warning");
  });
});

describe("Rounding the decimal value", () => {
  const shown = (value: number, decimals = 2) =>
    run(
      <Sum label="R" decimals={decimals}>
        <Given label="a" value={value} />
      </Sum>,
    ).result.shown;

  it("rounds the shortest decimal representation half away from zero", () => {
    expect(shown(1.005)).toBe(1.01);
    expect(shown(2.675)).toBe(2.68);
    expect(shown(0.285)).toBe(0.29);
    expect(shown(-1.005)).toBe(-1.01);
    expect(shown(1e-7, 8)).toBe(1e-7);
  });

  it("shows zero, never minus zero, for a value that rounds to zero", () => {
    expect(Object.is(shown(-0.001), 0)).toBe(true);
  });

  it("shows the invoice with its approximation mark", () => {
    const { result } = run(
      <Sum label="R">
        <Given label="a" value={1.005} decimals={2} />
        <Given label="b" value={2.675} decimals={2} />
        <Given label="c" value={0.285} decimals={2} />
      </Sum>,
    );
    expect(result.shown).toBe(3.97);
    expect(result.approximate).toBe(true);
  });
});

const given = (label: string, value: number) => <Given label={label} value={value} />;

describe("float noise", () => {
  const difference = (
    <Difference label="D">
      {given("a", 0.3)}
      {given("b", 0.1)}
      {given("c", 0.2)}
    </Difference>
  );

  it("shows zero for what cancels out, and divides by it as by zero", () => {
    expect(run(difference).result.shown).toBe(0);
    expect(
      run(
        <Quotient label="Q">
          {given("one", 1)}
          {difference}
        </Quotient>,
      ).result.absence?.kind,
    ).toBe("zero");
  });

  it("keeps a small result that is real", () => {
    expect(run(<Sum label="S">{given("a", 1e-9)}{given("b", 2e-9)}</Sum>).result.value).toBe(3e-9);
    expect(run(<Sum label="S">{given("a", 1e9)}{given("b", -1e9)}{given("c", 1e-3)}</Sum>).result.value).toBe(1e-3);
    expect(run(<Sum label="S">{given("a", 9007199254740000)}{given("b", -1)}</Sum>).result.value).toBe(9007199254739999);
    const third = <Quotient label="T">{given("one", 1)}{given("three", 3)}</Quotient>;
    expect(run(<Product label="P">{third}{given("n", 3)}</Product>).result.value).toBe(1);
  });

  it("does not raise an alarm, or miss a target, for a value that stands on the bound", () => {
    const upper = run(
      <Sum label="S" limits={[{ side: "upper", value: 0.3, severity: "alarm" }]}>
        {given("a", 0.1)}
        {given("b", 0.2)}
      </Sum>,
    ).result;
    expect(upper.verdict).toBe("ok");
    const target = run(
      <Difference label="D" target={0.2}>
        {given("a", 0.3)}
        {given("b", 0.1)}
      </Difference>,
    ).result;
    expect(target.assessment?.deviation).toBe(0);
    const product = run(
      <Product label="P" limits={[{ side: "upper", value: 0.3, severity: "alarm" }]}>
        {given("a", 0.1)}
        {given("b", 3)}
      </Product>,
    ).result;
    expect(product.verdict).toBe("ok");
  });
});

describe("what a tree of quantities carries upwards", () => {
  it("shows a given with every place it was given", () => {
    const { byLabel } = run(
      <Sum label="R">
        <Given label="a" value={1.2345} />
      </Sum>,
    );
    expect(byLabel("a").shown).toBe(1.2345);
  });

  it("names a missing given once, though two operands lack it", () => {
    const { result } = run(
      <Sum label="R">
        <Given id="a" label="a" value={null} />
        <Product label="p">
          <Ref to="a" />
          <Given label="b" value={2} />
        </Product>
      </Sum>,
    );
    expect(result.absence).toMatchObject({ labels: ["a"] });
  });

  it("names what is missing rather than a divisor of zero", () => {
    const { result } = run(
      <Quotient label="R">
        <Given label="a" value={null} />
        <Given label="b" value={0} />
      </Quotient>,
    );
    expect(result.absence).toMatchObject({ kind: "missing", label: "a" });
  });

  it("does not carry a verdict from inside a quantity that is only referred to", () => {
    const { byLabel } = run(
      <Sum label="R">
        <Sum id="s" label="s">
          <Given label="a" value={5} limits={[{ value: 1, side: "upper", severity: "alarm" }]} />
        </Sum>
        <Sum label="t">
          <Ref to="s" />
        </Sum>
      </Sum>,
    );
    expect(byLabel("s").worst).toBe("alarm");
    expect(byLabel("t").worst).toBeUndefined();
  });

  it("takes a given that is no finite number for missing", () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const { result } = run(
        <Sum label="R">
          <Given label="a" value={value} />
        </Sum>,
      );
      expect(result).toMatchObject({ value: null, absence: { kind: "missing" } });
    }
  });
});
