/**
 * Badge injection into text fields.
 * Handles textarea, input, and contenteditable.
 *
 * If a badge already exists in the text, it is replaced with the new one.
 *
 * For contenteditable (Twitter/X Draft.js, LinkedIn, etc.):
 * We simulate a paste event with DataTransfer, which framework editors
 * handle natively.
 */
import type { FieldType } from "./field-detector.js";
import { BADGE_DOMAIN } from "../shared/config.js";

// Matches existing badge lines including surrounding whitespace.
// Two patterns: strict (emoji + Human-typed + middle-dot + URL)
// and broad fallback (any line containing Human-typed and a known badge domain).
const knownBadgeDomains = [...new Set([BADGE_DOMAIN, "poha.ink"])]
  .map((domain) => domain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  .join("|");
const BADGE_PATTERNS = [
  new RegExp(
    `[\\r\\n]*\\s*\\u270D[\\uFE0E\\uFE0F]?\\s*Human[\\s\\-]*typed\\s*[\\u00B7\\u2022\\u22C5·•]\\s*(?:${knownBadgeDomains})/\\S+`,
    "g"
  ),
  new RegExp(`[\\r\\n]*[^\\n]*Human[\\s\\-]*typed[^\\n]*(?:${knownBadgeDomains})/\\S+`, "g"),
];

/**
 * Strip any existing badge from text, return clean text.
 */
export function stripBadgeFromText(text: string): string {
  let result = text;
  for (const pattern of BADGE_PATTERNS) {
    // Reset lastIndex since patterns have /g flag
    pattern.lastIndex = 0;
    result = result.replace(pattern, "");
  }
  return result.trimEnd();
}

export function injectBadge(
  element: HTMLElement,
  fieldType: FieldType,
  shortId: string
): boolean {
  const badgeSuffix = `\n\n✍️ Human-typed · ${BADGE_DOMAIN}/${shortId}`;

  if (fieldType === "textarea" || fieldType === "input") {
    return injectIntoValueField(
      element as HTMLTextAreaElement | HTMLInputElement,
      badgeSuffix
    );
  }

  return injectIntoContentEditable(element, badgeSuffix);
}

function injectIntoValueField(
  element: HTMLTextAreaElement | HTMLInputElement,
  badgeSuffix: string
): boolean {
  // Strip existing badge, then append new one
  const cleanText = stripBadgeFromText(element.value);
  const newValue = cleanText + badgeSuffix;

  const nativeSet = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(element),
    "value"
  )?.set;

  if (nativeSet) {
    nativeSet.call(element, newValue);
  } else {
    element.value = newValue;
  }

  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function injectIntoContentEditable(
  element: HTMLElement,
  badgeSuffix: string
): boolean {
  // Get current text content, strip existing badge, build replacement
  const currentText = element.innerText || "";
  const cleanText = stripBadgeFromText(currentText);
  const fullText = cleanText + badgeSuffix;

  // Select all content and replace with clean text + new badge via paste
  element.focus();
  const sel = window.getSelection();
  if (sel) {
    sel.selectAllChildren(element);
  }

  try {
    const dt = new DataTransfer();
    dt.setData("text/plain", fullText);
    const pasteEvent = new ClipboardEvent("paste", {
      clipboardData: dt,
      bubbles: true,
      cancelable: true,
    });
    element.dispatchEvent(pasteEvent);
    return true;
  } catch {
    // DataTransfer or ClipboardEvent constructor not supported
  }

  // Last resort: copy to actual clipboard
  fallbackClipboard(badgeSuffix);
  return false;
}

function fallbackClipboard(text: string): void {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    Object.assign(ta.style, {
      position: "fixed",
      left: "-9999px",
      top: "-9999px",
      opacity: "0",
    });
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  } catch {
    navigator.clipboard.writeText(text).catch(() => {});
  }

  showToast("✍️ Badge copied — press Ctrl+V / ⌘V to paste");
}

function showToast(message: string): void {
  const existing = document.getElementById("poha-toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "poha-toast";
  toast.textContent = message;
  Object.assign(toast.style, {
    position: "fixed",
    bottom: "24px",
    left: "50%",
    transform: "translateX(-50%)",
    background: "#22c55e",
    color: "white",
    padding: "12px 24px",
    borderRadius: "10px",
    fontSize: "15px",
    fontWeight: "600",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    zIndex: "2147483647",
    boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
    transition: "opacity 0.3s, transform 0.3s",
    opacity: "1",
  });

  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(-50%) translateY(10px)";
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
