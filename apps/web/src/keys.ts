/**
 * Ed25519 key management via IndexedDB.
 * Generates a keypair on first use, persists it for future sessions.
 */
import * as ed from "@noble/ed25519";
import { ml_dsa87 } from "@noble/post-quantum/ml-dsa.js";
import { get, set } from "idb-keyval";
import { bytesToBase64Url, bytesToHex, ML_DSA_87_CONTEXT } from "@poha/sdk";

const PRIVKEY_KEY = "poha_ed25519_privkey";
const PUBKEY_KEY = "poha_ed25519_pubkey";
const PQ_PRIVKEY_KEY = "poha_ml_dsa_87_privkey";
const PQ_PUBKEY_KEY = "poha_ml_dsa_87_pubkey";

export interface KeyPair {
  privateKey: Uint8Array;
  publicKey: Uint8Array;
  publicKeyHex: string;
  mlDsa87SecretKey: Uint8Array;
  mlDsa87PublicKey: Uint8Array;
  mlDsa87PublicKeyBase64: string;
}

let cached: KeyPair | null = null;

/**
 * Get or generate the Ed25519 keypair.
 * Stored in IndexedDB, cached in memory for the session.
 */
export async function getKeyPair(): Promise<KeyPair> {
  if (cached) return cached;

  // Try loading from IndexedDB
  const storedPriv = await get<Uint8Array>(PRIVKEY_KEY);
  const storedPub = await get<Uint8Array>(PUBKEY_KEY);
  const storedPqPriv = await get<Uint8Array>(PQ_PRIVKEY_KEY);
  const storedPqPub = await get<Uint8Array>(PQ_PUBKEY_KEY);

  if (storedPriv && storedPub) {
    const pqKeys = storedPqPriv && storedPqPub
      ? { secretKey: storedPqPriv, publicKey: storedPqPub }
      : ml_dsa87.keygen();
    if (!storedPqPriv || !storedPqPub) {
      await set(PQ_PRIVKEY_KEY, pqKeys.secretKey);
      await set(PQ_PUBKEY_KEY, pqKeys.publicKey);
    }
    cached = {
      privateKey: storedPriv,
      publicKey: storedPub,
      publicKeyHex: bytesToHex(storedPub),
      mlDsa87SecretKey: pqKeys.secretKey,
      mlDsa87PublicKey: pqKeys.publicKey,
      mlDsa87PublicKeyBase64: bytesToBase64Url(pqKeys.publicKey),
    };
    return cached;
  }

  // Generate new keypair
  const privateKey = ed.utils.randomPrivateKey();
  const publicKey = await ed.getPublicKeyAsync(privateKey);
  const pqKeys = ml_dsa87.keygen();

  await set(PRIVKEY_KEY, privateKey);
  await set(PUBKEY_KEY, publicKey);
  await set(PQ_PRIVKEY_KEY, pqKeys.secretKey);
  await set(PQ_PUBKEY_KEY, pqKeys.publicKey);

  cached = {
    privateKey,
    publicKey,
    publicKeyHex: bytesToHex(publicKey),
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
