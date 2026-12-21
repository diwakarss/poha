import { describe, expect, test, beforeEach } from "bun:test";
import type { BadgeHistoryEntry } from "../src/shared/messages.js";

/**
 * Test badge history storage logic.
 * Uses an in-memory mock of chrome.storage.local since the real API
 * is not available in test environment.
 */

// In-memory chrome.storage mock
const storage: Record<string, unknown> = {};
const mockChromeStorage = {
  local: {
    async get(key: string) {
      return { [key]: storage[key] };
    },
    async set(items: Record<string, unknown>) {
      Object.assign(storage, items);
    },
  },
};

// Inline the history logic with the mock
const STORAGE_KEY = "poha_badge_history";
const MAX_ENTRIES = 50;

async function addBadge(entry: BadgeHistoryEntry): Promise<void> {
  const entries = await getAll();
  entries.unshift(entry);
  if (entries.length > MAX_ENTRIES) {
    entries.length = MAX_ENTRIES;
  }
  await mockChromeStorage.local.set({ [STORAGE_KEY]: entries });
}

async function getRecent(n: number = 10): Promise<BadgeHistoryEntry[]> {
  const entries = await getAll();
  return entries.slice(0, n);
}

async function getAll(): Promise<BadgeHistoryEntry[]> {
  const stored = await mockChromeStorage.local.get(STORAGE_KEY);
  return (stored[STORAGE_KEY] as BadgeHistoryEntry[] | undefined) ?? [];
}

function makeBadge(id: string, timestamp: number = Date.now()): BadgeHistoryEntry {
  return {
    shortId: id,
    badgeUrl: `https://poha.ink/v/${id}`,
    effortBand: "moderate",
    compositionDurationMs: 30000,
    textPreview: `Test message ${id}`,
    timestamp,
  };
}

describe("badge history", () => {
  beforeEach(() => {
    delete storage[STORAGE_KEY];
  });

  test("stores a badge entry", async () => {
    await addBadge(makeBadge("abc"));
    const recent = await getRecent(10);
    expect(recent.length).toBe(1);
    expect(recent[0].shortId).toBe("abc");
  });

  test("returns empty array when no history", async () => {
    const recent = await getRecent(10);
    expect(recent).toEqual([]);
  });

  test("most recent badge is first", async () => {
    await addBadge(makeBadge("first", 1000));
    await addBadge(makeBadge("second", 2000));
    await addBadge(makeBadge("third", 3000));

    const recent = await getRecent(10);
    expect(recent[0].shortId).toBe("third");
    expect(recent[1].shortId).toBe("second");
    expect(recent[2].shortId).toBe("first");
  });

  test("getRecent limits results", async () => {
    for (let i = 0; i < 10; i++) {
      await addBadge(makeBadge(`badge-${i}`));
    }
    const recent = await getRecent(3);
    expect(recent.length).toBe(3);
  });

  test("evicts oldest when exceeding 50 entries", async () => {
    // Add 55 entries
    for (let i = 0; i < 55; i++) {
      await addBadge(makeBadge(`badge-${i}`, i));
    }

    const all = await getAll();
    expect(all.length).toBe(50);
    // Oldest entries (0-4) should be evicted
    expect(all[all.length - 1].shortId).toBe("badge-5");
    // Newest should be first
    expect(all[0].shortId).toBe("badge-54");
  });
});
