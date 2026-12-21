import { describe, expect, test } from "bun:test";
import { buildCalibrationPayload } from "@poha/sdk";
import type { RawSignals } from "@poha/sdk";

const baseSignals: RawSignals = {
  durationMs: 45123.456,
  entropy: 2.34567,
  pasteRatio: 0.12345,
  revisionRate: 5.678,
  eventDensity: 1.9876,
  jitter: 1.2345,
};

describe("buildCalibrationPayload", () => {
  test("rounds entropy to 2 decimal places", () => {
    const payload = buildCalibrationPayload(baseSignals, "web_keyboard", 100, "en");
    expect(payload.entropy).toBe(2.35);
  });

  test("rounds duration_ms to integer", () => {
    const payload = buildCalibrationPayload(baseSignals, "web_keyboard", 100, "en");
    expect(payload.duration_ms).toBe(45123);
  });

  test("rounds paste_ratio to 3 decimal places", () => {
    const payload = buildCalibrationPayload(baseSignals, "web_keyboard", 100, "en");
    expect(payload.paste_ratio).toBe(0.123);
  });

  test("rounds revision_rate to 1 decimal place", () => {
    const payload = buildCalibrationPayload(baseSignals, "web_keyboard", 100, "en");
    expect(payload.revision_rate).toBe(5.7);
  });

  test("rounds event_density to 1 decimal place", () => {
    const payload = buildCalibrationPayload(baseSignals, "web_keyboard", 100, "en");
    expect(payload.event_density).toBe(2.0);
  });

  test("rounds jitter to 3 decimal places", () => {
    const payload = buildCalibrationPayload(baseSignals, "web_keyboard", 100, "en");
    expect(payload.jitter).toBe(1.235);
  });

  test("passes through input_method and locale", () => {
    const payload = buildCalibrationPayload(baseSignals, "web_keyboard", 100, "ja-JP");
    expect(payload.input_method).toBe("web_keyboard");
    expect(payload.locale).toBe("ja-JP");
  });
});

describe("text length bucketing", () => {
  test("len=0 → '0-50'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 0, "en");
    expect(p.text_length_bucket).toBe("0-50");
  });

  test("len=30 → '0-50'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 30, "en");
    expect(p.text_length_bucket).toBe("0-50");
  });

  test("len=49 → '0-50'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 49, "en");
    expect(p.text_length_bucket).toBe("0-50");
  });

  test("len=50 → '50-100'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 50, "en");
    expect(p.text_length_bucket).toBe("50-100");
  });

  test("len=51 → '50-100'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 51, "en");
    expect(p.text_length_bucket).toBe("50-100");
  });

  test("len=75 → '50-100'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 75, "en");
    expect(p.text_length_bucket).toBe("50-100");
  });

  test("len=100 → '100-500'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 100, "en");
    expect(p.text_length_bucket).toBe("100-500");
  });

  test("len=101 → '100-500'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 101, "en");
    expect(p.text_length_bucket).toBe("100-500");
  });

  test("len=200 → '100-500'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 200, "en");
    expect(p.text_length_bucket).toBe("100-500");
  });

  test("len=499 → '100-500'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 499, "en");
    expect(p.text_length_bucket).toBe("100-500");
  });

  test("len=500 → '500+'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 500, "en");
    expect(p.text_length_bucket).toBe("500+");
  });

  test("len=501 → '500+'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 501, "en");
    expect(p.text_length_bucket).toBe("500+");
  });

  test("len=1000 → '500+'", () => {
    const p = buildCalibrationPayload(baseSignals, "web_keyboard", 1000, "en");
    expect(p.text_length_bucket).toBe("500+");
  });
});
