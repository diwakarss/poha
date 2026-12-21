import type { Attestation, AttestationBase, EffortBand, Signer } from "./types.js";
import { canonicalJSON, toUTF8Bytes, bytesToHex } from "./canonical.js";
import { bytesToBase64Url } from "./encoding.js";
import { contentHash } from "./content.js";

/** Input method type */
export type InputMethod = "web_keyboard" | "accessibility_observed" | "compose_in_app";

export const ML_DSA_87_CONTEXT = "PoHA-attestation-v0.2";

/** Parameters for building an attestation */
export interface AttestationParams {
  /** Raw message text (will be normalized and hashed) */
  messageText: string;
  /** Composite effort score (0.0 to 1.0) */
  effortScore: number;
  /** Effort band */
  effortBand: EffortBand;
  /** Composition duration in milliseconds */
  compositionDurationMs: number;
  /** How the text was input */
  inputMethod: InputMethod;
  /** Final text length (after normalization) */
  finalTextLength: number;
  /** Ed25519 public key, hex-encoded with "ed25519:" prefix */
  signerPubkey: string;
  /** Ed25519 signing function */
  signer: Signer;
  /** ML-DSA-87 public key, base64url-encoded. Enables hybrid v0.2 output. */
  mlDsa87Pubkey?: string;
  /** ML-DSA-87 signing function. Required together with mlDsa87Pubkey. */
  mlDsa87Signer?: Signer;
}

/**
 * Build a signed attestation.
 *
 * 1. Construct the attestation fields
 * 2. Serialize to canonical JSON (RFC 8785)
 * 3. Sign with Ed25519 and, when supplied, ML-DSA-87
 * 4. Return hybrid v0.2 or legacy Ed25519-only v0.1
 */
export async function buildAttestation(
  params: AttestationParams
): Promise<Attestation> {
  const hash = await contentHash(params.messageText);

  // Round timestamp to hour precision for privacy (UTC, not local time)
  const now = new Date();
  now.setUTCMinutes(0, 0, 0);
  const timestampHour = now.toISOString();

  // Round effort score to 2 decimal places
  const roundedScore = Math.round(params.effortScore * 100) / 100;

  const fields: AttestationBase = {
    content_hash: hash,
    effort_score: roundedScore,
    effort_band: params.effortBand,
    composition_duration_ms: params.compositionDurationMs,
    input_method: params.inputMethod,
    final_text_length: params.finalTextLength,
    timestamp_hour: timestampHour,
  };

  if (Boolean(params.mlDsa87Pubkey) !== Boolean(params.mlDsa87Signer)) {
    throw new Error("ML-DSA-87 public key and signer must be provided together");
  }

  if (params.mlDsa87Pubkey && params.mlDsa87Signer) {
    const unsigned = {
      poha_version: "0.2" as const,
      ...fields,
      signer_keys: {
        ed25519: params.signerPubkey,
        ml_dsa_87: `ml-dsa-87:${params.mlDsa87Pubkey}`,
      },
    };
    const signingBytes = toUTF8Bytes(canonicalJSON(unsigned));
    const [edSignature, pqSignature] = await Promise.all([
      params.signer(signingBytes),
      params.mlDsa87Signer(signingBytes),
    ]);

    return {
      ...unsigned,
      signatures: {
        ed25519: `ed25519:${bytesToHex(edSignature)}`,
        ml_dsa_87: `ml-dsa-87:${bytesToBase64Url(pqSignature)}`,
      },
    };
  }

  const unsigned = {
    poha_version: "0.1",
    ...fields,
    signer_pubkey: params.signerPubkey,
  } as const;
  const signatureBytes = await params.signer(toUTF8Bytes(canonicalJSON(unsigned)));
  return {
    ...unsigned,
    signature: `ed25519:${bytesToHex(signatureBytes)}`,
  };
}
