/**
 * API client for the PoHA worker.
 * Defaults to the reference PoHA service; override with POHA_API_BASE at build time.
 */
import type { CalibrationSignals } from "@poha/sdk";
import { API_BASE } from "../shared/config.js";

export { API_BASE };

export interface AttestResponse {
  short_id: string;
  verify_url: string;
  remaining_today: number;
}

export interface AttestError {
  error: string;
}

export async function submitAttestation(
  attestation: Record<string, unknown>,
  calibrationSignals?: CalibrationSignals
): Promise<AttestResponse> {
  const body: Record<string, unknown> = { ...attestation };
  if (calibrationSignals) {
    body.calibration_signals = calibrationSignals;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/attest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Could not connect to server. Please check your connection and try again."
    );
  }

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const errorBody = (await res.json()) as AttestError;
      if (errorBody.error) message = errorBody.error;
    } catch {
      // non-JSON error body, use HTTP status
    }
    throw new Error(message);
  }

  return res.json() as Promise<AttestResponse>;
}
