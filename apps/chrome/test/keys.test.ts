import { describe, expect, test } from "bun:test";
import * as ed from "@noble/ed25519";
import { ml_dsa87 } from "@noble/post-quantum/ml-dsa.js";
import { bytesToBase64Url, bytesToHex } from "@poha/sdk";

/**
 * Test Ed25519 key generation and signing logic.
 * Tests the crypto operations directly since chrome.storage.local
 * is not available in test environment.
 */
describe("Ed25519 key operations", () => {
  test("generates a valid keypair", async () => {
    const privateKey = ed.utils.randomPrivateKey();
    const publicKey = await ed.getPublicKeyAsync(privateKey);

    expect(privateKey).toBeInstanceOf(Uint8Array);
    expect(publicKey).toBeInstanceOf(Uint8Array);
    expect(privateKey.length).toBe(32);
    expect(publicKey.length).toBe(32);
  });

  test("public key hex encoding is correct length", async () => {
    const privateKey = ed.utils.randomPrivateKey();
    const publicKey = await ed.getPublicKeyAsync(privateKey);
    const hex = bytesToHex(publicKey);

    expect(hex.length).toBe(64); // 32 bytes = 64 hex chars
    expect(/^[0-9a-f]+$/.test(hex)).toBe(true);
  });

  test("signing produces valid signature", async () => {
    const privateKey = ed.utils.randomPrivateKey();
    const publicKey = await ed.getPublicKeyAsync(privateKey);
    const message = new TextEncoder().encode("test message");

    const signature = await ed.signAsync(message, privateKey);
    expect(signature).toBeInstanceOf(Uint8Array);
    expect(signature.length).toBe(64);

    // Verify signature
    const isValid = await ed.verifyAsync(signature, message, publicKey);
    expect(isValid).toBe(true);
  });

  test("different messages produce different signatures", async () => {
    const privateKey = ed.utils.randomPrivateKey();
    const msg1 = new TextEncoder().encode("message 1");
    const msg2 = new TextEncoder().encode("message 2");

    const sig1 = await ed.signAsync(msg1, privateKey);
    const sig2 = await ed.signAsync(msg2, privateKey);

    expect(bytesToHex(sig1)).not.toBe(bytesToHex(sig2));
  });

  test("hex round-trip preserves key data", () => {
    const original = new Uint8Array([0, 1, 15, 16, 255, 128, 64, 32]);
    const hex = bytesToHex(original);
    expect(hex).toBe("00010f10ff804020");

    // Reverse
    const restored = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
      restored[i / 2] = parseInt(hex.substring(i, i + 2), 16);
    }
    expect(restored).toEqual(original);
  });

  test("ML-DSA-87 signs and verifies messages", () => {
    const keys = ml_dsa87.keygen();
    const message = new TextEncoder().encode("post-quantum test");
    const signature = ml_dsa87.sign(message, keys.secretKey);
    expect(ml_dsa87.verify(signature, message, keys.publicKey)).toBe(true);
    expect(bytesToBase64Url(keys.publicKey)).not.toContain("=");
  });
});
