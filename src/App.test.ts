import { expect, it } from "vitest";
import { validWidths } from "./App";

it("loads only finite panel widths inside the resize handle limits", () => {
  for (const value of [{}, { left: 248 }, { right: 480 }, { left: 440, right: 280 }]) expect(validWidths(value)).toBe(true);
  for (const value of [null, [], { left: "312" }, { left: NaN }, { right: Infinity }, { left: 247 }, { right: 481 }]) expect(validWidths(value)).toBe(false);
});
