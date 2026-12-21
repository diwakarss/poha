import { extractSignals } from "@poha/sdk";
import { computeScore } from "@poha/sdk";
import { buildAttestation } from "@poha/sdk";
import { normalizeContent } from "@poha/sdk";
import { buildCalibrationPayload } from "@poha/sdk";
import { getKeyPair, sign, signPostQuantum } from "../background/keys.js";
import { API_BASE, submitAttestation } from "../background/api.js";
import { addBadge, getRecent } from "../background/history.js";
import type {
  BackgroundMessage,
  ScoreUpdate,
  BadgeRequest,
  BadgeResponse,
  StateResponse,
} from "../shared/messages.js";

// Per-tab score tracking (survives within service worker lifetime)
const tabScores = new Map<number, ScoreUpdate>();

export default defineBackground(() => {
  // Generate keypair on install
  chrome.runtime.onInstalled.addListener(async () => {
    await getKeyPair();
  });

  // Message router
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const msg = message as BackgroundMessage;
    handleMessage(msg, sender)
      .then(sendResponse)
      .catch((err) => {
        console.error("PoHA background error:", err);
        sendResponse({ type: "badge_response", success: false, error: String(err.message ?? err) });
      });
    return true; // async response
  });
});

async function handleMessage(
  msg: BackgroundMessage,
  sender: chrome.runtime.MessageSender
): Promise<unknown> {
  switch (msg.type) {
    case "badge_request":
      return handleBadgeRequest(msg);

    case "score_update": {
      const tabId = sender.tab?.id;
      if (tabId != null) {
        tabScores.set(tabId, msg);
      }
      return undefined;
    }

    case "get_state":
      return handleGetState();

    case "toggle_enabled": {
      await chrome.storage.local.set({ poha_enabled: msg.enabled });
      // Broadcast to all content scripts
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (tab.id != null) {
          chrome.tabs.sendMessage(tab.id, {
            type: "enabled_changed",
            enabled: msg.enabled,
          }).catch(() => {
            // Tab may not have content script
          });
        }
      }
      return undefined;
    }

    case "calibration_opt_in": {
      await chrome.storage.local.set({
        poha_calibration_enabled: msg.enabled,
      });
      return undefined;
    }
  }
}

async function handleBadgeRequest(msg: BadgeRequest): Promise<BadgeResponse> {
  try {
    return await _handleBadgeRequest(msg);
  } catch (err) {
    console.error("PoHA badge request failed:", err);
    return { type: "badge_response", success: false, error: String((err as Error).message ?? err) };
  }
}

async function _handleBadgeRequest(msg: BadgeRequest): Promise<BadgeResponse> {
  const { messageText, events, fieldType } = msg;

  // Compute signals and score from raw events
  const rawSignals = extractSignals(events);
  const scoreResult = computeScore(rawSignals);

  // Get keypair for signing
  const kp = await getKeyPair();

  // Build attestation — messageText is already badge-stripped by content script
  const normalized = normalizeContent(messageText);
  const attestation = await buildAttestation({
    messageText,
    effortScore: scoreResult.score,
    effortBand: scoreResult.band,
    compositionDurationMs: rawSignals.durationMs,
    inputMethod: "web_keyboard",
    finalTextLength: normalized.length,
    signerPubkey: `ed25519:${kp.publicKeyHex}`,
    signer: sign,
    mlDsa87Pubkey: kp.mlDsa87PublicKeyBase64,
    mlDsa87Signer: signPostQuantum,
  });

  // Check calibration opt-in
  const storage = await chrome.storage.local.get("poha_calibration_enabled");
  const calibrationEnabled = storage.poha_calibration_enabled === true;

  let calibrationPayload = undefined;
  if (calibrationEnabled) {
    calibrationPayload = buildCalibrationPayload(
      rawSignals,
      "web_keyboard",
      normalized.length,
      navigator.language || "en"
    );
  }

  // Submit to API
  const response = await submitAttestation(
    attestation as unknown as Record<string, unknown>,
    calibrationPayload
  );

  const badgeUrl = `${API_BASE}${response.verify_url}`;

  // Save to history
  await addBadge({
    shortId: response.short_id,
    badgeUrl,
    effortBand: scoreResult.band,
    compositionDurationMs: rawSignals.durationMs,
    textPreview: messageText.substring(0, 50),
    timestamp: Date.now(),
  });

  return {
    type: "badge_response",
    success: true,
    shortId: response.short_id,
    badgeUrl,
  };
}

async function handleGetState(): Promise<StateResponse> {
  const storage = await chrome.storage.local.get([
    "poha_enabled",
    "poha_calibration_enabled",
  ]);

  // Get active tab's score
  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });
  const tabScore = activeTab?.id != null ? tabScores.get(activeTab.id) : null;

  const recentBadges = await getRecent(10);

  return {
    type: "state_response",
    enabled: storage.poha_enabled !== false, // default on
    currentScore: tabScore?.score ?? null,
    currentBand: tabScore?.band ?? null,
    recentBadges,
    calibrationEnabled: storage.poha_calibration_enabled === true,
  };
}
