import { describe, expect, test } from "bun:test";
import { classifyField } from "../src/content/field-detector.js";

describe("classifyField", () => {
  test("detects textarea", () => {
    const el = document.createElement("textarea");
    const result = classifyField(el);
    expect(result).not.toBeNull();
    expect(result!.fieldType).toBe("textarea");
    expect(result!.element).toBe(el);
  });

  test("detects input[type='text']", () => {
    const el = document.createElement("input");
    el.type = "text";
    const result = classifyField(el);
    expect(result).not.toBeNull();
    expect(result!.fieldType).toBe("input");
  });

  test("detects input with no type (defaults to text)", () => {
    const el = document.createElement("input");
    const result = classifyField(el);
    expect(result).not.toBeNull();
    expect(result!.fieldType).toBe("input");
  });

  test("detects contenteditable='true'", () => {
    const el = document.createElement("div");
    el.setAttribute("contenteditable", "true");
    const result = classifyField(el);
    expect(result).not.toBeNull();
    expect(result!.fieldType).toBe("contenteditable");
  });

  test("detects contenteditable='' (empty string means true)", () => {
    const el = document.createElement("div");
    el.setAttribute("contenteditable", "");
    const result = classifyField(el);
    expect(result).not.toBeNull();
    expect(result!.fieldType).toBe("contenteditable");
  });

  test("detects role='textbox'", () => {
    const el = document.createElement("div");
    el.setAttribute("role", "textbox");
    const result = classifyField(el);
    expect(result).not.toBeNull();
    expect(result!.fieldType).toBe("contenteditable");
  });

  test("rejects non-text elements", () => {
    expect(classifyField(document.createElement("div"))).toBeNull();
    expect(classifyField(document.createElement("span"))).toBeNull();
    expect(classifyField(document.createElement("p"))).toBeNull();
    expect(classifyField(document.createElement("button"))).toBeNull();
  });

  test("rejects input[type='password']", () => {
    const el = document.createElement("input");
    el.type = "password";
    expect(classifyField(el)).toBeNull();
  });

  test("rejects input[type='checkbox']", () => {
    const el = document.createElement("input");
    el.type = "checkbox";
    expect(classifyField(el)).toBeNull();
  });
});
