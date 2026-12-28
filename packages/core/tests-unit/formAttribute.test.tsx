// @vitest-environment jsdom
/* `form="id"`: a field outside its form belongs to it, as a native control does. */

import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import {
  ColorPicker, Combobox, DatePicker, DateRangePicker, DateTimePicker, DateTimeRangePicker, MultiSelect,
  NumberInput, RadioGroup, RangeSlider, SegmentedControl, TimeInput,
} from "../src";

afterEach(cleanup);

const options = [{ value: "a", label: "A" }, { value: "b", label: "B" }];
const day = new Date(2026, 2, 1);

describe('form="id"', () => {
  it("posts every field outside the form", () => {
    render(
      <>
        <form id="f" />
        <NumberInput form="f" name="number" defaultValue={1} />
        <TimeInput form="f" name="time" defaultValue="10:00" />
        <Combobox form="f" name="combo" options={options} defaultValue="a" />
        <MultiSelect form="f" name="multi" options={options} defaultValue={["a"]} />
        <ColorPicker form="f" name="color" defaultValue="#000000" />
        <DatePicker form="f" name="date" defaultValue={day} />
        <DateTimePicker form="f" name="datetime" defaultValue={day} />
        <DateRangePicker form="f" name="range" defaultValue={{ from: day, to: day }} />
        <DateTimeRangePicker form="f" name="timerange" defaultValue={{ from: day, to: day }} />
        <RadioGroup form="f" name="radio" options={options} defaultValue="a" />
        <SegmentedControl form="f" name="segment" options={options} defaultValue="a" />
        <RangeSlider form="f" name="slider" defaultValue={[10, 20]} />
      </>,
    );
    const posted = [...new FormData(document.querySelector("form")!).keys()];
    expect(posted.sort()).toEqual(
      [
        "number", "time", "combo", "multi", "color", "date", "datetime", "rangeStart", "rangeEnd",
        "timerangeStart", "timerangeEnd", "radio", "segment", "sliderStart", "sliderEnd",
      ].sort(),
    );
  });

  it("goes back to its start when that form is reset", () => {
    const { container } = render(
      <>
        <form id="f" />
        <RadioGroup form="f" name="radio" options={options} defaultValue="a" />
      </>,
    );
    const radios = container.querySelectorAll<HTMLInputElement>("input[type=radio]");
    act(() => radios[1]!.click());
    act(() => document.querySelector("form")!.reset());
    expect(new FormData(document.querySelector("form")!).get("radio")).toBe("a");
  });
});
