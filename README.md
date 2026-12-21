# PoHA — Proof of Human Attention

PoHA is a free, open-source, opt-in aid for showing how a message was composed. It
measures typing-process signals locally and creates a signed summary attestation; it
does not determine who wrote something or whether a text was AI-generated.

## Try it

**Chrome Extension demo** → [Chrome Web Store](https://chromewebstore.google.com/detail/poha-%E2%80%94-proof-of-human-att/hgfnfkpfplkoplgafagfnpogedpgpllf). The existing listing remains the demo release under its current publisher account; changes to this repository do not update the listing.

**Web App** → [web.poha.ink](https://web.poha.ink)

**Verify a badge:** `poha.ink/{id}`

## Privacy and methodology

The browser client computes signals on-device from event timing and character-count
changes: composition duration, rhythm variability, paste ratio, revisions, and event
density. It does not record key values. A naive bot that inserts uniform delays may
look less like varied typing, but these heuristics can be mimicked or bypassed; the
score is not proof of authorship, identity, or human attention.

When a badge is submitted, the PoHA service receives a SHA-256 content hash and a
summary attestation (score and band, duration, input method, text length, hour-rounded
timestamp, public key, and signature). Raw message text and raw event logs are not
sent to the service. In the extension, text and events are passed locally from the
content script to the extension worker for hashing and signing; the extension also
keeps a local badge history preview of up to 50 characters. Optional calibration
sharing is separate and opt-in; it sends aggregated signal values, a text-length
bucket, and locale without message text.

PoHA may be useful as an **opt-in context signal** in review workflows, including
Articles for Creation. It should not be used to accuse editors of AI use or replace
editorial review.

## Repository layout

| Path | Contents |
|---|---|
| `packages/sdk` | Signal extraction, scoring, canonicalization, and attestation builder |
| `packages/worker` | Cloudflare Worker API and verification pages |
| `apps/chrome` | Chrome extension source and tests |
| `apps/web` | Web compose app source and tests |
| `apps/landing-page` | Reference landing and privacy pages |
| `apps/blog` | Reference blog |

The existing Chrome Web Store listing is a separately published demo build. This
repository contains the extension source; it does not change the listing or publisher
account. Everything in this repository is MIT licensed.

## Install

```bash
npm install @poha/sdk
```

```typescript
import {
  extractSignals,
  computeScore,
  buildAttestation,
  TypingSession,
} from "@poha/sdk";
```

## Packages

| Package | What it does | License |
|---|---|---|
| `packages/sdk` | Signal engine, scoring, attestation builder | MIT |
| `packages/worker` | Cloudflare Worker — API and verification pages | MIT |
| `apps/chrome` | Chrome extension | MIT |
| `apps/web` | Web compose app | MIT |
| `apps/landing-page` | Reference landing and privacy pages | MIT |
| `apps/blog` | Reference blog | MIT |

Everything in this repo is MIT licensed.

## Scoring

Six signals, weighted sum, normalized to [0, 1]:

| Signal | Weight | Measures |
|---|---|---|
| Keystroke entropy | 20% | Variety in typing rhythm |
| Paste ratio | 20% | Pasted vs typed (less paste = higher) |
| Duration | 20% | Time composing (3s–180s) |
| Revision rate | 15% | Edits per 100 chars |
| Event density | 15% | Keystrokes per second |
| Jitter regularity | 10% | Variation in typing rhythm |

Bands: `none` (< 0.1), `low` (0.1–0.3), `moderate` (0.3–0.6), `high` (0.6+). Badge requires 0.3+.

## Run locally

```bash
bun install

# Worker API (localhost:8787)
bun run --cwd packages/worker dev

# Web app
bun run --cwd apps/web dev

# Chrome extension
bun run --cwd apps/chrome dev

# Build the shared SDK first; apps and worker consume its dist entrypoint
bun run --cwd packages/sdk build

# Test packages
bun run --cwd packages/sdk test
bun run --cwd packages/worker test

# App tests
bun run --cwd apps/chrome test
bun run --cwd apps/web test
```

## Deploy

```bash
# Worker; configure your own Cloudflare bindings first
bun run --cwd packages/worker deploy
```

`packages/worker/wrangler.toml` holds the live poha.ink reference deployment, which
the Deploy Worker workflow uses on every push to master. For a fork, copy
`packages/worker/wrangler.selfhost.example.toml` to `wrangler.selfhost.toml`, bind your
own Worker KV namespaces there, set `PUBLIC_APP_URL`/`ALLOWED_ORIGINS`, and deploy with
`bunx wrangler deploy --config wrangler.selfhost.toml`. Set
`POHA_API_BASE` when building the extension so its API endpoint and host permission
match your deployment. The web app's production endpoints are in
`apps/web/.env.production`. The landing page and blog upload to your PAGES KV
namespace; set `PAGES_KV_NAMESPACE_ID` when running either deploy script. The deploy
workflows from the original private app repository are intentionally not included.

## Docs

- [Whitepaper](./WHITEPAPER.md) — what PoHA measures, how it scores, where it breaks
- [Cryptography and migration](./CRYPTOGRAPHY.md) — SHA-256 content digests, hybrid signatures, and v0.1 compatibility

## Contributing

Issues, pull requests, and independent evaluations are welcome.
