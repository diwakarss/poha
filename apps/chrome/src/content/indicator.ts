/**
 * Floating indicator with ✍️ icon and SVG progress ring.
 * Ring fills from 0 → full circle as score increases.
 * Ring color: grey → amber → green based on effort band.
 * Click when green to trigger badge request.
 */
import type { EffortBand } from "@poha/sdk";

export type IndicatorState = "hidden" | "active" | "spinner" | "checkmark" | "error";

const RING_RADIUS = 17;
const RING_STROKE = 3.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const SVG_SIZE = (RING_RADIUS + RING_STROKE + 1) * 2; // ~43px
const INNER_SIZE = (RING_RADIUS - RING_STROKE - 1) * 2; // ~25px — fits inside ring

const COLORS = {
  grey: "#9ca3af",
  amber: "#f59e0b",
  green: "#22c55e",
  track: "#e5e7eb",
};

const INDICATOR_STYLES = `
:host {
  all: initial;
  position: fixed;
  z-index: 2147483647;
  pointer-events: none;
}

.indicator {
  pointer-events: auto;
  cursor: default;
  position: relative;
  width: ${SVG_SIZE}px;
  height: ${SVG_SIZE}px;
  transition: opacity 0.3s ease, transform 0.3s ease;
  opacity: 0;
  transform: scale(0.5);
}

.indicator[data-state="active"],
.indicator[data-state="spinner"],
.indicator[data-state="checkmark"],
.indicator[data-state="error"] {
  opacity: 1;
  transform: scale(1);
}

.indicator[data-state="hidden"] {
  opacity: 0;
  transform: scale(0.5);
  pointer-events: none;
}

.indicator[data-clickable="true"] {
  cursor: pointer;
}

.ring-svg {
  position: absolute;
  top: 0;
  left: 0;
  width: ${SVG_SIZE}px;
  height: ${SVG_SIZE}px;
  transform: rotate(-90deg);
}

.ring-track {
  fill: none;
  stroke: ${COLORS.track};
  stroke-width: ${RING_STROKE};
}

.ring-progress {
  fill: none;
  stroke: ${COLORS.grey};
  stroke-width: ${RING_STROKE};
  stroke-linecap: round;
  stroke-dasharray: ${RING_CIRCUMFERENCE};
  stroke-dashoffset: ${RING_CIRCUMFERENCE};
  transition: stroke-dashoffset 0.4s ease, stroke 0.3s ease;
}

.icon-container {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: ${INNER_SIZE}px;
  height: ${INNER_SIZE}px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: white;
  border-radius: 50%;
  font-size: 14px;
  line-height: 1;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

.tooltip {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-bottom: 6px;
  padding: 4px 8px;
  background: #1f2937;
  color: white;
  font-size: 11px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  border-radius: 4px;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.2s;
  pointer-events: none;
}

.indicator[data-clickable="true"]:hover .tooltip {
  opacity: 1;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.spinner-icon {
  width: 14px;
  height: 14px;
  border: 2px solid #e5e7eb;
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

.status-icon {
  font-size: 13px;
  font-weight: bold;
}
`;

export class Indicator {
  private host: HTMLDivElement;
  private shadow: ShadowRoot;
  private container: HTMLDivElement;
  private ringProgress: SVGCircleElement;
  private iconContainer: HTMLDivElement;
  private tooltip: HTMLDivElement;
  private state: IndicatorState = "hidden";
  private onBadgeClick: (() => void) | null = null;
  private lastFieldRect: DOMRect | null = null;

  constructor() {
    this.host = document.createElement("div");
    this.host.id = "poha-indicator-host";
    this.shadow = this.host.attachShadow({ mode: "closed" });

    const style = document.createElement("style");
    style.textContent = INDICATOR_STYLES;

    // Main container
    this.container = document.createElement("div");
    this.container.className = "indicator";
    this.container.dataset.state = "hidden";
    this.container.dataset.clickable = "false";

    // SVG ring
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ring-svg");
    svg.setAttribute("viewBox", `0 0 ${SVG_SIZE} ${SVG_SIZE}`);

    const center = SVG_SIZE / 2;

    const track = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    track.setAttribute("class", "ring-track");
    track.setAttribute("cx", String(center));
    track.setAttribute("cy", String(center));
    track.setAttribute("r", String(RING_RADIUS));

    this.ringProgress = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    this.ringProgress.setAttribute("class", "ring-progress");
    this.ringProgress.setAttribute("cx", String(center));
    this.ringProgress.setAttribute("cy", String(center));
    this.ringProgress.setAttribute("r", String(RING_RADIUS));

    svg.appendChild(track);
    svg.appendChild(this.ringProgress);

    // Icon container (smaller white circle centered inside ring)
    this.iconContainer = document.createElement("div");
    this.iconContainer.className = "icon-container";
    this.iconContainer.textContent = "✍️";

    // Tooltip
    this.tooltip = document.createElement("div");
    this.tooltip.className = "tooltip";
    this.tooltip.textContent = "Click to badge as human-typed";

    this.container.appendChild(svg);
    this.container.appendChild(this.iconContainer);
    this.container.appendChild(this.tooltip);

    this.shadow.appendChild(style);
    this.shadow.appendChild(this.container);
    document.body.appendChild(this.host);

    this.container.addEventListener("click", () => {
      if (this.container.dataset.clickable === "true" && this.onBadgeClick) {
        this.onBadgeClick();
      }
    });

    // Reposition on scroll/resize
    const throttledReposition = this.throttle(() => {
      if (this.lastFieldRect) {
        this.positionNearField(this.lastFieldRect);
      }
    }, 100);

    window.addEventListener("scroll", throttledReposition, true);
    window.addEventListener("resize", throttledReposition);
  }

  setOnBadgeClick(cb: () => void): void {
    this.onBadgeClick = cb;
  }

  /** Update indicator based on score (0-1), band, and event count. */
  updateState(band: EffortBand, eventCount: number, score: number = 0): void {
    if (eventCount < 5) {
      this.setState("hidden");
      return;
    }

    this.setState("active");

    // Update ring fill based on score
    const offset = RING_CIRCUMFERENCE * (1 - Math.min(score, 1));
    this.ringProgress.style.strokeDashoffset = String(offset);

    // Update ring color based on band
    let color = COLORS.grey;
    let clickable = false;
    switch (band) {
      case "none":
        color = COLORS.grey;
        break;
      case "low":
        color = COLORS.amber;
        break;
      case "moderate":
      case "high":
        color = COLORS.green;
        clickable = true;
        break;
    }
    this.ringProgress.style.stroke = color;
    this.container.dataset.clickable = String(clickable);

    // Restore icon
    this.iconContainer.textContent = "✍️";
    this.iconContainer.style.background = "white";
  }

  showSpinner(): void {
    this.setState("spinner");
    this.container.dataset.clickable = "false";
    this.iconContainer.innerHTML = "";
    const spinner = document.createElement("div");
    spinner.className = "spinner-icon";
    this.iconContainer.appendChild(spinner);
    this.iconContainer.style.background = "white";
  }

  showCheckmark(): void {
    this.setState("checkmark");
    this.container.dataset.clickable = "false";
    this.iconContainer.innerHTML = '<span class="status-icon" style="color: #22c55e">✓</span>';
    this.iconContainer.style.background = "white";

    // Fill ring completely green
    this.ringProgress.style.stroke = COLORS.green;
    this.ringProgress.style.strokeDashoffset = "0";

    setTimeout(() => {
      this.setState("hidden");
      this.iconContainer.textContent = "✍️";
      this.iconContainer.style.background = "white";
    }, 1500);
  }

  showError(): void {
    this.setState("error");
    this.container.dataset.clickable = "false";
    this.iconContainer.innerHTML = '<span class="status-icon" style="color: #ef4444">✗</span>';
    this.iconContainer.style.background = "white";
    this.ringProgress.style.stroke = "#ef4444";

    setTimeout(() => {
      this.setState("hidden");
      this.iconContainer.textContent = "✍️";
      this.iconContainer.style.background = "white";
    }, 2000);
  }

  positionNearField(rect: DOMRect): void {
    this.lastFieldRect = rect;
    const top = rect.top - SVG_SIZE / 2;
    const left = rect.right - SVG_SIZE + 4;

    const finalTop = Math.max(4, Math.min(top, window.innerHeight - SVG_SIZE));
    const finalLeft = Math.max(4, Math.min(left, window.innerWidth - SVG_SIZE));

    this.host.style.top = `${finalTop}px`;
    this.host.style.left = `${finalLeft}px`;
  }

  hide(): void {
    this.setState("hidden");
    this.lastFieldRect = null;
  }

  destroy(): void {
    this.host.remove();
  }

  private setState(state: IndicatorState): void {
    this.state = state;
    this.container.dataset.state = state;
  }

  private throttle(fn: () => void, ms: number): () => void {
    let pending = false;
    return () => {
      if (pending) return;
      pending = true;
      setTimeout(() => {
        pending = false;
        fn();
      }, ms);
    };
  }
}
