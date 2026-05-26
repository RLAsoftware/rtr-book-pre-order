import { describe, expect, it } from "vitest";
import {
  ADDON_SKUS,
  TIER_SKUS,
  addonTagId,
  isAddonSku,
  isTierSku,
  tierTagId,
} from "@/lib/keap/tags";

describe("tags — SKU constants", () => {
  it("exposes the five tier SKUs", () => {
    expect(TIER_SKUS).toEqual([
      "RTR-BUNDLE-1",
      "RTR-HC-10",
      "RTR-HC-25",
      "RTR-HC-50",
      "RTR-HC-100",
    ]);
  });

  it("exposes the three add-on SKUs", () => {
    expect(ADDON_SKUS).toEqual([
      "RTR-ADDON-AGENCY",
      "RTR-ADDON-MASTERMIND",
      "RTR-ADDON-VIP101",
    ]);
  });
});

describe("tags — isTierSku / isAddonSku", () => {
  it("isTierSku narrows known tier strings", () => {
    expect(isTierSku("RTR-HC-25")).toBe(true);
    expect(isTierSku("RTR-ADDON-AGENCY")).toBe(false);
    expect(isTierSku("garbage")).toBe(false);
  });

  it("isAddonSku narrows known add-on strings", () => {
    expect(isAddonSku("RTR-ADDON-VIP101")).toBe(true);
    expect(isAddonSku("RTR-HC-25")).toBe(false);
    expect(isAddonSku("garbage")).toBe(false);
  });
});

describe("tags — tierTagId resolves all 5 tiers from env", () => {
  it.each([
    ["RTR-BUNDLE-1", 1001],
    ["RTR-HC-10", 1002],
    ["RTR-HC-25", 1003],
    ["RTR-HC-50", 1004],
    ["RTR-HC-100", 1005],
  ] as const)("%s -> %i", (sku, expected) => {
    expect(tierTagId(sku)).toBe(expected);
  });
});

describe("tags — addonTagId resolves all 3 add-ons + handles null/missing", () => {
  it.each([
    ["RTR-ADDON-AGENCY", 2001],
    ["RTR-ADDON-MASTERMIND", 2002],
    ["RTR-ADDON-VIP101", 2003],
  ] as const)("%s -> %i", (sku, expected) => {
    expect(addonTagId(sku)).toBe(expected);
  });

  it("returns null for null", () => {
    expect(addonTagId(null)).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(addonTagId("")).toBeNull();
  });

  it('returns null for "none" sentinel', () => {
    expect(addonTagId("none")).toBeNull();
  });

  it("returns null for unknown SKU", () => {
    expect(addonTagId("RTR-MYSTERY-SKU")).toBeNull();
  });
});
