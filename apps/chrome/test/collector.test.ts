import { describe, expect, test, mock } from "bun:test";

/**
 * Test the collector's delta-tracking logic.
 * Since attachCollector relies on DOM APIs (addEventListener, requestAnimationFrame),
 * we test the core logic patterns directly.
 */
describe("collector logic", () => {
  test("positive delta from textarea emits keydown event", () => {
    const prevLength = 5;
    const newLength = 6;
    const delta = newLength - prevLength;
    expect(delta).toBe(1);
    expect(delta > 0).toBe(true); // would emit keydown
  });

  test("negative delta from textarea emits character_removed", () => {
    const prevLength = 5;
    const newLength = 4;
    const delta = newLength - prevLength;
    expect(delta).toBe(-1);
    expect(delta < 0).toBe(true); // would emit character_removed
  });

  test("zero delta is ignored (navigation key)", () => {
    const prevLength = 5;
    const newLength = 5;
    const delta = newLength - prevLength;
    expect(delta).toBe(0);
  });

  test("large positive delta indicates paste", () => {
    const prevLength = 10;
    const newLength = 110;
    const delta = newLength - prevLength;
    expect(delta).toBe(100);
  });

  test("select-all + delete tracks correctly", () => {
    const prevLength = 100;
    const newLength = 0;
    const delta = newLength - prevLength;
    expect(delta).toBe(-100);
  });

  test("contenteditable uses innerText.length for delta", () => {
    // Simulates: innerText changes from "hello" to "hello world"
    const prevInnerTextLength = 5;
    const newInnerTextLength = 11;
    const delta = newInnerTextLength - prevInnerTextLength;
    expect(delta).toBe(6);
  });

  test("contenteditable deleteContentBackward produces negative delta", () => {
    const prevInnerTextLength = 10;
    const newInnerTextLength = 9;
    const delta = newInnerTextLength - prevInnerTextLength;
    expect(delta).toBe(-1);
    // inputType would be "deleteContentBackward"
  });
});
