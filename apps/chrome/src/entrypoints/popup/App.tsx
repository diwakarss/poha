import { useState, useEffect } from "preact/hooks";
import type { StateResponse, BadgeHistoryEntry } from "../../shared/messages.js";
import { API_BASE } from "../../shared/config.js";
import type { EffortBand } from "@poha/sdk";

function bandColor(band: EffortBand | null): string {
  switch (band) {
    case "high":
      return "#22c55e";
    case "moderate":
      return "#f59e0b";
    case "low":
      return "#9ca3af";
    default:
      return "#d1d5db";
  }
}

function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function App() {
  const [state, setState] = useState<StateResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    chrome.runtime.sendMessage({ type: "get_state" }, (response: StateResponse) => {
      if (response?.type === "state_response") {
        setState(response);
      }
      setLoading(false);
    });
  }, []);

  function toggleEnabled() {
    if (!state) return;
    const newEnabled = !state.enabled;
    chrome.runtime.sendMessage({ type: "toggle_enabled", enabled: newEnabled });
    setState({ ...state, enabled: newEnabled });
  }

  function toggleCalibration() {
    if (!state) return;
    const newEnabled = !state.calibrationEnabled;
    chrome.runtime.sendMessage({
      type: "calibration_opt_in",
      enabled: newEnabled,
    });
    setState({ ...state, calibrationEnabled: newEnabled });
  }

  if (loading) {
    return <div class="popup">Loading...</div>;
  }

  if (!state) {
    return <div class="popup">Could not connect to extension.</div>;
  }

  return (
    <div class="popup">
      <header class="header">
        <span class="logo">✍️ PoHA</span>
        <button
          class={`toggle ${state.enabled ? "on" : "off"}`}
          onClick={toggleEnabled}
        >
          {state.enabled ? "ON" : "OFF"}
        </button>
      </header>

      {state.enabled && (
        <>
          <section class="score-section">
            <div class="score-bar">
              <ScoreBar score={state.currentScore} band={state.currentBand} />
            </div>
            <div class="score-label">
              {state.currentScore != null ? (
                <>
                  <span style={{ color: bandColor(state.currentBand) }}>
                    {state.currentBand}
                  </span>
                  {" · "}
                  {state.currentScore.toFixed(2)}
                </>
              ) : (
                <span class="muted">Start typing to see your score</span>
              )}
            </div>
          </section>

          {state.recentBadges.length > 0 && (
            <section class="history-section">
              <h3>Recent badges</h3>
              {state.recentBadges.slice(0, 5).map((badge) => (
                <BadgeItem key={badge.shortId} badge={badge} />
              ))}
            </section>
          )}

          <section class="calibration-section">
            <label class="checkbox-label">
              <input
                type="checkbox"
                checked={state.calibrationEnabled}
                onChange={toggleCalibration}
              />
              Share anonymous typing stats
            </label>
            <p class="hint">
              Helps improve effort detection. No content is shared.
            </p>
          </section>
        </>
      )}

      <footer class="footer">
        <a href={API_BASE} target="_blank" rel="noopener">
          {new URL(API_BASE).host}
        </a>
      </footer>
    </div>
  );
}

function ScoreBar({
  score,
  band,
}: {
  score: number | null;
  band: EffortBand | null;
}) {
  const width = score != null ? Math.round(score * 100) : 0;
  return (
    <div class="bar-track">
      <div
        class="bar-fill"
        style={{
          width: `${width}%`,
          backgroundColor: bandColor(band),
        }}
      />
    </div>
  );
}

function BadgeItem({ badge }: { badge: BadgeHistoryEntry }) {
  return (
    <div class="badge-item">
      <div class="badge-text">
        "{badge.textPreview}
        {badge.textPreview.length >= 50 ? "..." : ""}"
      </div>
      <div class="badge-meta">
        <span style={{ color: bandColor(badge.effortBand) }}>
          {badge.effortBand}
        </span>
        {" · "}
        {timeAgo(badge.timestamp)}
      </div>
    </div>
  );
}
