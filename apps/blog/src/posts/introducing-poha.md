---
title: Introducing PoHA — Proof of Human Attention
description: AI writes like you now. PoHA is an open-source tool that proves
  when you typed something yourself, without reading what you typed.
date: 2026-04-08
og_image: https://poha.ink/og-image.png
---
People already think your messages are AI-generated. PoHA gives you a way to prove them wrong.

## What is PoHA?

PoHA (Proof of Human Attention) measures your typing behavior. Keystroke timing, pauses, revisions, paste events, without ever reading what you type. If enough human effort is detected, you get a badge: a short link anyone can tap to verify.

```
Spent the morning debugging a race condition that
only shows up under load. Three hours for one line.

✍️ Human-typed · poha.ink/iYraB
```

## How it works

Six signals are measured while you type:

* **Keystroke entropy** - variety in your typing rhythm
* **Paste ratio** - how much was pasted vs typed
* **Duration** - time spent composing
* **Revision rate** - edits per 100 characters
* **Event density** - keystrokes per second
* **Jitter regularity** - detects scripted vs human rhythm

These combine into a single effort score. If it passes the threshold, you get a verifiable badge.

## Privacy first

PoHA never reads your message content. The only time your text is accessed is when you click the badge button, at that point, it's hashed on your device. The hash is sent to our server. The text itself never leaves your device.

No accounts. No tracking. No analytics. Open source.

## Try it

* [Chrome Extension](https://chromewebstore.google.com/detail/poha-%E2%80%94-proof-of-human-att/hgfnfkpfplkoplgafagfnpogedpgpllf) - badge your emails, tweets, and messages
* [Web App](https://web.poha.ink) - try it right now in your browser
* [GitHub](https://github.com/diwakarss/poha) - view the source, file issues, submit attack papers

Built by [@1nimit](https://x.com/1nimit).

✍️ Human-typed · [poha.ink/aGzmn](https://poha.ink/aGzmn)
