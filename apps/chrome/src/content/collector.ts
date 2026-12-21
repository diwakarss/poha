/**
 * Signal collector for text input fields.
 * Adapted from web/src/collector.ts with contenteditable support.
 */
import type { InputEvent as PohaInputEvent } from "@poha/sdk";
import type { FieldType } from "./field-detector.js";

export type EventCallback = (event: PohaInputEvent) => void;

/**
 * Get the text length of an element based on its field type.
 */
function getTextLength(element: HTMLElement, fieldType: FieldType): number {
  if (fieldType === "textarea" || fieldType === "input") {
    return (element as HTMLTextAreaElement | HTMLInputElement).value.length;
  }
  // contenteditable
  return element.innerText.length;
}

/**
 * Attach event listeners to a text field and call onEvent for each typing action.
 * Returns a cleanup function.
 */
export function attachCollector(
  element: HTMLElement,
  fieldType: FieldType,
  onEvent: EventCallback
): () => void {
  let prevLength = getTextLength(element, fieldType);

  function handleKeydown() {
    const now = Date.now();
    requestAnimationFrame(() => {
      const newLength = getTextLength(element, fieldType);
      const delta = newLength - prevLength;
      prevLength = newLength;

      if (delta > 0) {
        onEvent({ timestamp: now, type: "keydown", charCountDelta: delta });
      } else if (delta < 0) {
        onEvent({
          timestamp: now,
          type: "character_removed",
          charCountDelta: delta,
        });
      }
    });
  }

  function handlePaste() {
    const now = Date.now();
    requestAnimationFrame(() => {
      const newLength = getTextLength(element, fieldType);
      const delta = newLength - prevLength;
      prevLength = newLength;
      if (delta > 0) {
        onEvent({ timestamp: now, type: "paste", charCountDelta: delta });
      }
    });
  }

  function handleInput(e: Event) {
    // For contenteditable, use input event's inputType for deletion detection
    if (fieldType === "contenteditable" && e instanceof InputEvent) {
      const inputType = e.inputType;
      if (
        inputType === "deleteContentBackward" ||
        inputType === "deleteContentForward" ||
        inputType === "deleteByCut" ||
        inputType === "deleteByDrag"
      ) {
        const now = Date.now();
        const newLength = getTextLength(element, fieldType);
        const delta = newLength - prevLength;
        prevLength = newLength;
        if (delta < 0) {
          onEvent({
            timestamp: now,
            type: "character_removed",
            charCountDelta: delta,
          });
        }
        return;
      }
    }
  }

  function handleFocus() {
    prevLength = getTextLength(element, fieldType);
  }

  element.addEventListener("keydown", handleKeydown);
  element.addEventListener("paste", handlePaste);
  element.addEventListener("input", handleInput);
  element.addEventListener("focus", handleFocus);

  return () => {
    element.removeEventListener("keydown", handleKeydown);
    element.removeEventListener("paste", handlePaste);
    element.removeEventListener("input", handleInput);
    element.removeEventListener("focus", handleFocus);
  };
}
