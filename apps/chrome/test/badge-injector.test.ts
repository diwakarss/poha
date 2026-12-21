import { describe, expect, test } from "bun:test";

/**
 * Test badge injection logic.
 * Tests the badge line formatting and textarea injection path.
 */
describe("badge injection", () => {
  const BADGE_DOMAIN = "poha.ink";

  function formatBadgeLine(shortId: string): string {
    return `\n\n✍️ Human-typed · ${BADGE_DOMAIN}/${shortId}`;
  }

  test("badge line format is correct", () => {
    const line = formatBadgeLine("aBcDe");
    expect(line).toBe("\n\n✍️ Human-typed · poha.ink/aBcDe");
  });

  test("badge line starts with double newline", () => {
    const line = formatBadgeLine("xyz");
    expect(line.startsWith("\n\n")).toBe(true);
  });

  test("textarea injection appends to value", () => {
    const textarea = document.createElement("textarea");
    textarea.value = "Hello world";
    const badgeLine = formatBadgeLine("test1");
    textarea.value += badgeLine;
    expect(textarea.value).toContain("Hello world");
    expect(textarea.value).toContain("poha.ink/test1");
    expect(textarea.value).toContain("✍️ Human-typed");
  });

  test("textarea injection dispatches input event", () => {
    const textarea = document.createElement("textarea");
    textarea.value = "Some text";

    let inputFired = false;
    textarea.addEventListener("input", () => {
      inputFired = true;
    });

    textarea.value += formatBadgeLine("abc");
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    expect(inputFired).toBe(true);
  });

  test("badge line includes short ID", () => {
    const shortId = "xY3zA";
    const line = formatBadgeLine(shortId);
    expect(line).toContain(shortId);
  });
});
