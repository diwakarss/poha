import { Window } from "happy-dom";

const window = new Window({ url: "https://localhost" });

// Register DOM globals
const globals = [
  "document",
  "HTMLElement",
  "HTMLTextAreaElement",
  "HTMLInputElement",
  "HTMLDivElement",
  "Element",
  "Event",
  "FocusEvent",
  "InputEvent",
  "KeyboardEvent",
  "ClipboardEvent",
  "MutationObserver",
  "Node",
] as const;

for (const key of globals) {
  if (key in window) {
    (globalThis as any)[key] = (window as any)[key];
  }
}
