/**
 * Ed25519 key management via chrome.storage.local.
 * Generates a keypair on first use, persists it for future sessions.
 */
import * as ed from "@noble/ed25519";
import { ml_dsa87 } from "@noble/post-quantum/ml-dsa.js";
import { base64UrlToBytes, bytesToBase64Url, bytesToHex, ML_DSA_87_CONTEXT } from "@poha/sdk";

// Configure sha512 for @noble/ed25519 v2.x using crypto.subtle (available in MV3 service workers)
ed.etc.sha512Async = async (...messages: Uint8Array[]): Promise<Uint8Array> => {
  const merged = ed.etc.concatBytes(...messages);
  const hash = await crypto.subtle.digest("SHA-512", merged);
  return new Uint8Array(hash);
};

const STORAGE_KEY = "poha_ed25519_keys";

export interface KeyPair {
  privateKey: Uint8Array;
  publicKey: Uint8Array;
  publicKeyHex: string;
  mlDsa87SecretKey: Uint8Array;
  mlDsa87PublicKey: Uint8Array;
  mlDsa87PublicKeyBase64: string;
}

let cached: KeyPair | null = null;

/** Serialize Uint8Array to storable format (hex string) */
function toHex(bytes: Uint8Array): string {
  return bytesToHex(bytes);
}

/** Deserialize hex string back to Uint8Array */
function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Get or generate the Ed25519 keypair.
 * Stored in chrome.storage.local, cached in memory for the service worker lifetime.
 */
export async function getKeyPair(): Promise<KeyPair> {
  if (cached) return cached;

  // Try loading from chrome.storage.local
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const data = stored[STORAGE_KEY] as
    | {
        privateKeyHex: string;
        publicKeyHex: string;
        mlDsa87SecretKey?: string;
        mlDsa87PublicKey?: string;
      }
    | undefined;

  if (data?.privateKeyHex && data?.publicKeyHex) {
    const privateKey = fromHex(data.privateKeyHex);
    const publicKey = fromHex(data.publicKeyHex);
    const storedPqSecret = data.mlDsa87SecretKey
      ? base64UrlToBytes(data.mlDsa87SecretKey)
      : null;
    const storedPqPublic = data.mlDsa87PublicKey
      ? base64UrlToBytes(data.mlDsa87PublicKey)
      : null;
    const pqKeys = storedPqSecret && storedPqPublic
      ? { secretKey: storedPqSecret, publicKey: storedPqPublic }
      : ml_dsa87.keygen();
    cached = {
      privateKey,
      publicKey,
      publicKeyHex: data.publicKeyHex,
      mlDsa87SecretKey: pqKeys.secretKey,
      mlDsa87PublicKey: pqKeys.publicKey,
      mlDsa87PublicKeyBase64: bytesToBase64Url(pqKeys.publicKey),
    };
    if (!storedPqSecret || !storedPqPublic) {
      await chrome.storage.local.set({
        [STORAGE_KEY]: {
          ...data,
          mlDsa87SecretKey: bytesToBase64Url(pqKeys.secretKey),
          mlDsa87PublicKey: bytesToBase64Url(pqKeys.publicKey),
        },
      });
    }
    return cached;
  }

  // Generate new keypair
  const privateKey = ed.utils.randomPrivateKey();
  const publicKey = await ed.getPublicKeyAsync(privateKey);
  const pqKeys = ml_dsa87.keygen();
  const publicKeyHex = toHex(publicKey);

  await chrome.storage.local.set({
    [STORAGE_KEY]: {
      privateKeyHex: toHex(privateKey),
      publicKeyHex,
      mlDsa87SecretKey: bytesToBase64Url(pqKeys.secretKey),
      mlDsa87PublicKey: bytesToBase64Url(pqKeys.publicKey),
    },
  });

  cached = {
    privateKey,
    publicKey,
    publicKeyHex,
    mlDsa87SecretKey: pqKeys.secretKey,
    mlDsa87PublicKey: pqKeys.publicKey,
    mlDsa87PublicKeyBase64: bytesToBase64Url(pqKeys.publicKey),
  };
  return cached;
}

/**
 * Sign bytes with the stored private key.
 * This is the Signer implementation for the SDK.
 */
export async function sign(bytes: Uint8Array): Promise<Uint8Array> {
  const kp = await getKeyPair();
  return ed.signAsync(bytes, kp.privateKey);
}

export async function signPostQuantum(bytes: Uint8Array): Promise<Uint8Array> {
  const kp = await getKeyPair();
  return ml_dsa87.sign(bytes, kp.mlDsa87SecretKey, {
    context: new TextEncoder().encode(ML_DSA_87_CONTEXT),
  });
}
