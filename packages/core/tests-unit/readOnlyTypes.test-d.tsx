/* A control HTML gives no `readonly` to has none in its type, checked by the compiler as part of
   `typecheck`. A line under `@ts-expect-error` MUST yield an error. */

import { Checkbox, FileInput, RangeSlider, Select, Slider, Switch } from "../src";

export function ReadOnly() {
  return (
    <>
      {/* @ts-expect-error HTML ignores it on a checkbox */}
      <Checkbox readOnly />
      {/* @ts-expect-error HTML ignores it on a switch */}
      <Switch readOnly />
      {/* @ts-expect-error HTML ignores it on a range input */}
      <Slider aria-label="a" readOnly />
      {/* @ts-expect-error HTML ignores it on a range input */}
      <RangeSlider readOnly />
      {/* @ts-expect-error HTML ignores it on a select */}
      <Select aria-label="b" readOnly />
      {/* @ts-expect-error HTML ignores it on a file input */}
      <FileInput readOnly />
    </>
  );
}
