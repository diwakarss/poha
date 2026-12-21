import { describe, expect, test } from "bun:test";
import type { EffortBand } from "../src/sdk/types.js";

/**
 * Test indicator state transition logic.
 * Tests the state determination and ring fill logic.
 */

function determineIndicatorState(
  band: EffortBand,
  eventCount: number
): "hidden" | "active" {
  if (eventCount < 5) return "hidden";
  return "active";
}

function getRingColor(band: EffortBand): string {
  switch (band) {
    case "none":
      return "#9ca3af"; // grey
    case "low":
      return "#f59e0b"; // amber
    case "moderate":
    case "high":
      return "#22c55e"; // green
  }
}

function isClickable(band: EffortBand): boolean {
  return band === "moderate" || band === "high";
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 16; // radius = 16

function getRingOffset(score: number): number {
  return RING_CIRCUMFERENCE * (1 - Math.min(score, 1));
}

describe("indicator state logic", () => {
  test("hidden when eventCount < 5", () => {
    expect(determineIndicatorState("none", 0)).toBe("hidden");
    expect(determineIndicatorState("high", 4)).toBe("hidden");
    expect(determineIndicatorState("moderate", 3)).toBe("hidden");
  });

  test("active when eventCount >= 5", () => {
    expect(determineIndicatorState("none", 5)).toBe("active");
    expect(determineIndicatorState("low", 50)).toBe("active");
    expect(determineIndicatorState("high", 200)).toBe("active");
  });

  test("threshold at exactly 5 events shows active", () => {
    expect(determineIndicatorState("low", 5)).toBe("active");
    expect(determineIndicatorState("low", 4)).toBe("hidden");
  });
});

describe("ring color", () => {
  test("grey when band=none", () => {
    expect(getRingColor("none")).toBe("#9ca3af");
  });

  test("amber when band=low", () => {
    expect(getRingColor("low")).toBe("#f59e0b");
  });

  test("green when band=moderate", () => {
    expect(getRingColor("moderate")).toBe("#22c55e");
  });

  test("green when band=high", () => {
    expect(getRingColor("high")).toBe("#22c55e");
  });
});

describe("clickable state", () => {
  test("not clickable when none or low", () => {
    expect(isClickable("none")).toBe(false);
    expect(isClickable("low")).toBe(false);
  });

  test("clickable when moderate or high", () => {
    expect(isClickable("moderate")).toBe(true);
    expect(isClickable("high")).toBe(true);
  });
});

describe("ring fill progress", () => {
  test("empty ring at score 0", () => {
    const offset = getRingOffset(0);
    expect(offset).toBe(RING_CIRCUMFERENCE);
  });

  test("half-filled at score 0.5", () => {
    const offset = getRingOffset(0.5);
    expect(offset).toBeCloseTo(RING_CIRCUMFERENCE * 0.5, 2);
  });

  test("full ring at score 1.0", () => {
    const offset = getRingOffset(1.0);
    expect(offset).toBe(0);
  });

  test("clamped at score > 1.0", () => {
    const offset = getRingOffset(1.5);
    expect(offset).toBe(0);
  });

  test("partial fill at score 0.3 (badge-ready threshold)", () => {
    const offset = getRingOffset(0.3);
    expect(offset).toBeCloseTo(RING_CIRCUMFERENCE * 0.7, 2);
  });
});
