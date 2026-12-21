/**
 * Detect text input fields on the page.
 * Uses focusin events + MutationObserver to catch dynamically added fields.
 */

export type FieldType = "textarea" | "input" | "contenteditable";

export interface DetectedField {
  element: HTMLElement;
  fieldType: FieldType;
}

/**
 * Classify an element as a text input field, or return null if it isn't one.
 */
export function classifyField(element: Element): DetectedField | null {
  if (element instanceof HTMLTextAreaElement) {
    return { element, fieldType: "textarea" };
  }

  if (element instanceof HTMLInputElement) {
    const textTypes = ["text", "search", "url", "email", ""];
    if (textTypes.includes(element.type.toLowerCase())) {
      return { element, fieldType: "input" };
    }
    return null;
  }

  if (element instanceof HTMLElement) {
    const isEditable =
      element.getAttribute("contenteditable") === "true" ||
      element.getAttribute("contenteditable") === "" ||
      element.getAttribute("role") === "textbox";
    if (isEditable) {
      return { element, fieldType: "contenteditable" };
    }
  }

  return null;
}

/**
 * Start observing for text fields. Calls onFieldFocused when a text field gains focus.
 * Returns a cleanup function.
 */
export function observeFields(
  onFieldFocused: (field: DetectedField) => void
): () => void {
  function handleFocusIn(e: FocusEvent) {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const field = classifyField(target);
    if (field) {
      onFieldFocused(field);
    }
  }

  document.addEventListener("focusin", handleFocusIn, true);

  // MutationObserver to catch dynamically added fields that may already have focus
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof Element)) continue;
        // Check the node itself
        const field = classifyField(node);
        if (field && document.activeElement === node) {
          onFieldFocused(field);
        }
        // Check descendants
        const editables = node.querySelectorAll(
          'textarea, input[type="text"], input:not([type]), [contenteditable="true"], [contenteditable=""], [role="textbox"]'
        );
        for (const el of editables) {
          if (document.activeElement === el) {
            const f = classifyField(el);
            if (f) onFieldFocused(f);
          }
        }
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });

  return () => {
    document.removeEventListener("focusin", handleFocusIn, true);
    observer.disconnect();
  };
}
