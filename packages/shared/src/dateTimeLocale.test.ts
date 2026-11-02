import { describe, expect, it } from "vite-plus/test";

import { createDateTimeFormatter, resolveDateTimeLocale } from "./dateTimeLocale.ts";

describe("resolveDateTimeLocale", () => {
  it("takes the shape from the region's language, deferring to the runtime on unusable input", () => {
    expect(resolveDateTimeLocale("en-HR")).toEqual({ words: "en-HR", shape: "hr-Latn-HR" });
    expect(resolveDateTimeLocale(null)).toEqual({ words: undefined, shape: undefined });
    expect(resolveDateTimeLocale("en_GB")).toEqual({ words: undefined, shape: undefined });
  });
});

describe("createDateTimeFormatter", () => {
  it("orders and punctuates like the region and names months in the language", () => {
    // oxlint-disable-next-line effecttsgo/global-date -- Formatting is checked against local wall-clock time.
    const date = new Date(2026, 9, 8, 15, 5);
    expect(
      createDateTimeFormatter(resolveDateTimeLocale("en-HR"), {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(date),
    ).toBe("8. Oct 2026.");
  });
});
