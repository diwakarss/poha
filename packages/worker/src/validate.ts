import * as ed from "@noble/ed25519";
import { ml_dsa87 } from "@noble/post-quantum/ml-dsa.js";
import { base64UrlToBytes, canonicalJSON, ML_DSA_87_CONTEXT } from "@poha/sdk";
import type { Attestation } from "./types.js";

const VALID_BANDS = ["none", "low", "moderate", "high"] as const;
const VALID_INPUT_METHODS = ["web_keyboard", "accessibility_observed", "compose_in_app"] as const;
const MAX_TIMESTAMP_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

/** Band thresholds for consistency checking */
const BAND_THRESHOLDS = {
  none: [0.0, 0.1],
  low: [0.1, 0.3],
  moderate: [0.3, 0.6],
  high: [0.6, 1.0],
} as const;

/** Hex string to Uint8Array. Returns null if invalid. */
function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/.test(hex)) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function hasExactKeys(value: unknown, expected: string[]): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const actual = Object.keys(value).sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validate an attestation: structure, signature, timestamp, score/band consistency.
 */
export async function validateAttestation(att: Attestation): Promise<ValidationResult> {
  // 1. Version check
  if (!att || typeof att !== "object" || (att.poha_version !== "0.1" && att.poha_version !== "0.2")) {
    return { valid: false, error: "unsupported version" };
  }

  // 2. Required fields and type guards
  if (!att.content_hash || !att.timestamp_hour) {
    return { valid: false, error: "missing required fields" };
  }
  if (
    typeof att.content_hash !== "string" ||
    typeof att.timestamp_hour !== "string" ||
    typeof att.input_method !== "string" ||
    typeof att.effort_band !== "string"
  ) {
    return { valid: false, error: "fields must be strings" };
  }
  if (att.poha_version === "0.1") {
    if (typeof att.signer_pubkey !== "string" || typeof att.signature !== "string") {
      return { valid: false, error: "key and signature fields must be strings" };
    }
  } else {
    if (!hasExactKeys(att.signer_keys, ["ed25519", "ml_dsa_87"]) ||
        !hasExactKeys(att.signatures, ["ed25519", "ml_dsa_87"])) {
      return { valid: false, error: "invalid v0.2 key or signature fields" };
    }
    if (Object.values(att.signer_keys).some((value) => typeof value !== "string") ||
        Object.values(att.signatures).some((value) => typeof value !== "string")) {
      return { valid: false, error: "key and signature fields must be strings" };
    }
  }

  // 3. Content hash format
  if (!/^sha256:[0-9a-f]{64}$/.test(att.content_hash)) {
    return { valid: false, error: "invalid content_hash format" };
  }

  // 4. Effort score range
  if (typeof att.effort_score !== "number" || att.effort_score < 0 || att.effort_score > 1) {
    return { valid: false, error: "effort_score must be 0.0 to 1.0" };
  }

  // 5. Valid band
  if (!VALID_BANDS.includes(att.effort_band as any)) {
    return { valid: false, error: `invalid effort_band: ${att.effort_band}` };
  }

  // 6. Score/band consistency
  const [bandMin, bandMax] = BAND_THRESHOLDS[att.effort_band];
  if (att.effort_score < bandMin || att.effort_score > bandMax) {
    return { valid: false, error: `effort_score ${att.effort_score} inconsistent with band ${att.effort_band}` };
  }

  // 7. Valid input method
  if (!VALID_INPUT_METHODS.includes(att.input_method as any)) {
    return { valid: false, error: `invalid input_method: ${att.input_method}` };
  }

  // 8. Timestamp format and freshness
  const tsRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:00:00\.000Z$/;
  if (!tsRegex.test(att.timestamp_hour)) {
    return { valid: false, error: "timestamp_hour must be rounded to the hour" };
  }
  const tsDate = new Date(att.timestamp_hour);
  if (isNaN(tsDate.getTime())) {
    return { valid: false, error: "invalid timestamp_hour" };
  }
  const age = Date.now() - tsDate.getTime();
  if (age > MAX_TIMESTAMP_AGE_MS) {
    return { valid: false, error: "timestamp_hour is older than 24 hours" };
  }
  if (age < -MAX_TIMESTAMP_AGE_MS) {
    return { valid: false, error: "timestamp_hour is in the future" };
  }

  // 9. Positive duration and text length
  if (typeof att.composition_duration_ms !== "number" || att.composition_duration_ms < 0 || att.composition_duration_ms > 86_400_000) {
    return { valid: false, error: "composition_duration_ms must be 0 to 86400000" };
  }
  if (typeof att.final_text_length !== "number" || att.final_text_length < 0 || att.final_text_length > 100_000) {
    return { valid: false, error: "final_text_length must be 0 to 100000" };
  }

  // 10. Verify the signatures for the declared format.
  const pubkey = att.poha_version === "0.1" ? att.signer_pubkey : att.signer_keys?.ed25519;
  const signature = att.poha_version === "0.1" ? att.signature : att.signatures?.ed25519;
  if (typeof pubkey !== "string" || typeof signature !== "string") {
    return { valid: false, error: "missing Ed25519 key or signature" };
  }
  const unsigned = att.poha_version === "0.1"
    ? (({ signature: _signature, ...rest }) => rest)(att)
    : (({ signatures: _signatures, ...rest }) => rest)(att);
  const signingInput = new TextEncoder().encode(canonicalJSON(unsigned as Record<string, unknown>));

  const pubkeyMatch = pubkey.match(/^ed25519:([0-9a-f]+)$/);
  if (!pubkeyMatch) {
    return { valid: false, error: "invalid signer_pubkey format" };
  }
  if (pubkeyMatch[1].length !== 64) {
    return { valid: false, error: "invalid signer_pubkey length" };
  }
  const pubkeyBytes = hexToBytes(pubkeyMatch[1]);
  if (!pubkeyBytes) {
    return { valid: false, error: "invalid signer_pubkey hex encoding" };
  }

  // Parse signature: "ed25519:<hex>"
  const sigMatch = signature.match(/^ed25519:([0-9a-f]+)$/);
  if (!sigMatch) {
    return { valid: false, error: "invalid signature format" };
  }
  if (sigMatch[1].length !== 128) {
    return { valid: false, error: "invalid signature length" };
  }
  const sigBytes = hexToBytes(sigMatch[1]);
  if (!sigBytes) {
    return { valid: false, error: "invalid signature hex encoding" };
  }

  try {
    const valid = await ed.verifyAsync(sigBytes, signingInput, pubkeyBytes);
    if (!valid) {
      return { valid: false, error: "signature verification failed" };
    }
    if (att.poha_version === "0.2") {
      const pqPubkeyMatch = att.signer_keys.ml_dsa_87.match(/^ml-dsa-87:([A-Za-z0-9_-]+)$/);
      const pqSignatureMatch = att.signatures.ml_dsa_87.match(/^ml-dsa-87:([A-Za-z0-9_-]+)$/);
      if (!pqPubkeyMatch || !pqSignatureMatch) {
        return { valid: false, error: "invalid ML-DSA-87 key or signature format" };
      }
      const pqPubkey = base64UrlToBytes(pqPubkeyMatch[1]);
      const pqSignature = base64UrlToBytes(pqSignatureMatch[1]);
      if (
        !pqPubkey ||
        pqPubkey.length !== ml_dsa87.lengths.publicKey ||
        !pqSignature ||
        pqSignature.length !== ml_dsa87.lengths.signature
      ) {
        return { valid: false, error: "invalid ML-DSA-87 key or signature length" };
      }
      if (!ml_dsa87.verify(pqSignature, signingInput, pqPubkey, {
        context: new TextEncoder().encode(ML_DSA_87_CONTEXT),
      })) {
        return { valid: false, error: "ML-DSA-87 signature verification failed" };
      }
    }
  } catch {
    return { valid: false, error: "signature verification error" };
  }

  return { valid: true };
}
