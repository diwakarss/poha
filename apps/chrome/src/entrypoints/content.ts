import { TypingSession } from "@poha/sdk";
import { extractSignals } from "@poha/sdk";
import { computeScore } from "@poha/sdk";
import { BADGE_READY_THRESHOLD } from "@poha/sdk";
import type { InputEvent as PohaInputEvent } from "@poha/sdk";
import {
  observeFields,
  type DetectedField,
  type FieldType,
} from "../content/field-detector.js";
import { attachCollector } from "../content/collector.js";
import { Indicator } from "../content/indicator.js";
import { injectBadge, stripBadgeFromText } from "../content/badge-injector.js";
import type { BadgeRequest, BadgeResponse, EnabledChanged } from "../shared/messages.js";

interface FieldSession {
  session: TypingSession;
  cleanup: () => void;
  inactivityTimer: ReturnType<typeof setTimeout>;
  fieldType: FieldType;
}

const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const SCORE_DEBOUNCE_MS = 300;

/** Safe wrapper for chrome.runtime.sendMessage — silently fails if context is invalidated. */
function safeSendMessage(
  message: unknown,
  callback?: (response: any) => void
): void {
  try {
    if (!chrome.runtime?.id) return; // Extension context invalidated
    if (callback) {
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          // Silently ignore — context may be invalidated
        }
        callback(response);
      });
    } else {
      chrome.runtime.sendMessage(message).catch(() => {});
    }
  } catch {
    // Extension context invalidated
  }
}

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",

  main() {
    let enabled = true;
    const fieldSessions = new WeakMap<Element, FieldSession>();
    const indicator = new Indicator();
    let activeElement: HTMLElement | null = null;
    let scoreDebounceTimer: ReturnType<typeof setTimeout> | undefined;
    let badgeInProgress = false;

    // Listen for enabled state changes from background
    try {
      chrome.runtime.onMessage.addListener((message) => {
        const msg = message as EnabledChanged;
        if (msg.type === "enabled_changed") {
          enabled = msg.enabled;
          if (!enabled) {
            indicator.hide();
          }
        }
      });
    } catch {
      // Context invalidated
    }

    // Check initial enabled state
    try {
      chrome.storage.local.get("poha_enabled", (result) => {
        if (chrome.runtime.lastError) return;
        enabled = result.poha_enabled !== false;
      });
    } catch {
      // Context invalidated
    }

    // Set up badge click handler
    indicator.setOnBadgeClick(() => {
      if (badgeInProgress) return;
      if (!activeElement) return;
      const fieldSession = fieldSessions.get(activeElement);
      if (!fieldSession) return;

      const events = fieldSession.session.getEvents();
      const score = fieldSession.session.score();
      if (score.score < BADGE_READY_THRESHOLD) return;

      badgeInProgress = true;
      const targetElement = activeElement;

      // Get the text content, stripping any existing badge
      let messageText = "";
      if (
        fieldSession.fieldType === "textarea" ||
        fieldSession.fieldType === "input"
      ) {
        messageText = (
          targetElement as HTMLTextAreaElement | HTMLInputElement
        ).value;
      } else {
        messageText = targetElement.innerText;
      }
      messageText = stripBadgeFromText(messageText);

      indicator.showSpinner();

      // Spinner timeout — recover if background never responds
      const spinnerTimeout = setTimeout(() => {
        if (badgeInProgress) {
          badgeInProgress = false;
          indicator.showError();
        }
      }, 15_000);

      const request: BadgeRequest = {
        type: "badge_request",
        messageText,
        events: events as PohaInputEvent[],
        fieldType: fieldSession.fieldType,
      };

      safeSendMessage(request, (response: BadgeResponse) => {
        clearTimeout(spinnerTimeout);
        badgeInProgress = false;
        if (!response?.type) {
          indicator.showError();
          return;
        }
        if (response.success) {
          injectBadge(targetElement, fieldSession.fieldType, response.shortId);
          indicator.showCheckmark();
          // Do NOT reset session — keep accumulating events for potential re-badge
        } else {
          indicator.showError();
        }
      });
    });

    // Watch for DOM removal of tracked elements — hide indicator if active element is removed
    const removalObserver = new MutationObserver((mutations) => {
      if (!activeElement) return;
      for (const mutation of mutations) {
        for (const removed of mutation.removedNodes) {
          if (
            removed === activeElement ||
            (removed instanceof Element && removed.contains(activeElement))
          ) {
            cleanupField(activeElement);
            return;
          }
        }
      }
    });
    removalObserver.observe(document.body, { childList: true, subtree: true });

    // Observe text fields
    const cleanupObserver = observeFields((field: DetectedField) => {
      if (!enabled) return;

      const { element, fieldType } = field;
      activeElement = element;

      let fieldSession = fieldSessions.get(element);
      if (fieldSession) {
        clearTimeout(fieldSession.inactivityTimer);
        fieldSession.inactivityTimer = setTimeout(
          () => cleanupField(element),
          INACTIVITY_TIMEOUT_MS
        );
        indicator.positionNearField(element.getBoundingClientRect());
        updateIndicator(fieldSession);
        return;
      }

      const session = new TypingSession();
      const cleanup = attachCollector(element, fieldType, (event) => {
        session.addEvent(event);

        const fs = fieldSessions.get(element);
        if (fs) {
          clearTimeout(fs.inactivityTimer);
          fs.inactivityTimer = setTimeout(
            () => cleanupField(element),
            INACTIVITY_TIMEOUT_MS
          );
        }

        clearTimeout(scoreDebounceTimer);
        scoreDebounceTimer = setTimeout(() => {
          const fs = fieldSessions.get(element);
          if (fs) updateIndicator(fs);
        }, SCORE_DEBOUNCE_MS);
      });

      fieldSession = {
        session,
        cleanup,
        inactivityTimer: setTimeout(
          () => cleanupField(element),
          INACTIVITY_TIMEOUT_MS
        ),
        fieldType,
      };

      fieldSessions.set(element, fieldSession);
      indicator.positionNearField(element.getBoundingClientRect());
    });

    function updateIndicator(fieldSession: FieldSession) {
      const scoreResult = fieldSession.session.score();
      indicator.updateState(scoreResult.band, fieldSession.session.eventCount, scoreResult.score);

      safeSendMessage({
        type: "score_update",
        score: scoreResult.score,
        band: scoreResult.band,
        eventCount: fieldSession.session.eventCount,
        durationMs:
          fieldSession.session.eventCount > 1
            ? fieldSession.session.getEvents()[
                fieldSession.session.eventCount - 1
              ].timestamp -
              fieldSession.session.getEvents()[0].timestamp
            : 0,
      });
    }

    function cleanupField(element: Element) {
      const fs = fieldSessions.get(element);
      if (fs) {
        fs.cleanup();
        clearTimeout(fs.inactivityTimer);
        fieldSessions.delete(element);
      }
      if (activeElement === element) {
        indicator.hide();
        activeElement = null;
      }
    }
  },
});
