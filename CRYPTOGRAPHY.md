# Cryptography and migration

## Algorithms

The content digest remains **SHA-256**. It is not a signing algorithm: it binds a
proof to message content without including the content itself. SHA-256 remains suitable
for this use; Grover's algorithm reduces its effective preimage strength, but does not
make it practical to recover arbitrary messages from their digest.

Ed25519 is not post-quantum and would not resist a sufficiently capable fault-tolerant
quantum computer running Shor's algorithm.

## Attestation formats

The verifier continues to accept **v0.1** attestations with Ed25519 only. This keeps
existing links verifiable.

New browser clients create **v0.2** hybrid attestations. They contain Ed25519 and
NIST-standardized **ML-DSA-87 (FIPS 204)** public keys and signatures. Both signatures
cover the same RFC 8785 canonical JSON, including both public keys; v0.2 verification
requires both signatures to pass. ML-DSA-87 is selected over ML-DSA-65 for its higher
security category and longer-term margin. ML-DSA-87 keys/signatures are base64url
encoded and use the fixed `PoHA-attestation-v0.2` ML-DSA context; Ed25519 remains
hex-encoded.

```json
{
  "poha_version": "0.2",
  "signer_keys": {
    "ed25519": "ed25519:<hex>",
    "ml_dsa_87": "ml-dsa-87:<base64url>"
  },
  "signatures": {
    "ed25519": "ed25519:<hex>",
    "ml_dsa_87": "ml-dsa-87:<base64url>"
  }
}
```

The Ed25519 signature supports existing tooling and the ML-DSA-87 signature provides
post-quantum authentication. The Worker accepts either both v0.2 signatures or a
legacy v0.1 signature; it never accepts a v0.2 proof based only on the classical
signature.

## Key storage and compatibility

The extension keeps both secret keys in `chrome.storage.local`; the web client keeps
them in IndexedDB. Existing Ed25519 keys are retained when a client adds its ML-DSA-87
key. Private keys never leave the browser. v0.1 proofs remain verifiable, but the
client does not re-sign old proofs, and changing a signer key does not change already
issued attestations.

This migration does not make an attestation proof of identity, authorship, or human
attention. It upgrades the signature layer's resistance to future quantum attacks.
