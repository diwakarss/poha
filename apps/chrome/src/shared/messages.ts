import type { InputEvent as PohaInputEvent, EffortBand } from "@poha/sdk";

// Re-export aliased to avoid DOM InputEvent collision
export type { PohaInputEvent };

/** Content script → Background: request a badge for composed text */
export type BadgeRequest = {
  type: "badge_request";
  messageText: string;
  events: PohaInputEvent[];
  fieldType: "textarea" | "input" | "contenteditable";
};

/** Background → Content script: badge result */
export type BadgeResponse =
  | { type: "badge_response"; success: true; shortId: string; badgeUrl: string }
  | { type: "badge_response"; success: false; error: string };

/** Content script → Background: live score update for popup display */
export type ScoreUpdate = {
  type: "score_update";
  score: number;
  band: EffortBand;
  eventCount: number;
  durationMs: number;
};

/** Popup → Background: request current state */
export type GetState = { type: "get_state" };

/** Popup → Background: toggle extension on/off */
export type ToggleEnabled = { type: "toggle_enabled"; enabled: boolean };

/** Popup → Background: toggle calibration opt-in */
export type CalibrationOptIn = { type: "calibration_opt_in"; enabled: boolean };

/** Background → Popup: current state response */
export type StateResponse = {
  type: "state_response";
  enabled: boolean;
  currentScore: number | null;
  currentBand: EffortBand | null;
  recentBadges: BadgeHistoryEntry[];
  calibrationEnabled: boolean;
};

/** Background → Content script: enabled state changed */
export type EnabledChanged = {
  type: "enabled_changed";
  enabled: boolean;
};

/** Stored badge history entry */
export interface BadgeHistoryEntry {
  shortId: string;
  badgeUrl: string;
  effortBand: EffortBand;
  compositionDurationMs: number;
  textPreview: string;
  timestamp: number;
}

/** Union of all messages sent TO the background */
export type BackgroundMessage =
  | BadgeRequest
  | ScoreUpdate
  | GetState
  | ToggleEnabled
  | CalibrationOptIn;

/** Union of all messages sent FROM the background */
export type BackgroundResponse = BadgeResponse | StateResponse;
