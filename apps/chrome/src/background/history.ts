/**
 * Badge history CRUD in chrome.storage.local.
 * Keeps the last 50 badges.
 */
import type { BadgeHistoryEntry } from "../shared/messages.js";

const STORAGE_KEY = "poha_badge_history";
const MAX_ENTRIES = 50;

/** Add a badge to history, evicting oldest if over limit. */
export async function addBadge(entry: BadgeHistoryEntry): Promise<void> {
  const entries = await getAll();
  entries.unshift(entry);
  if (entries.length > MAX_ENTRIES) {
    entries.length = MAX_ENTRIES;
  }
  await chrome.storage.local.set({ [STORAGE_KEY]: entries });
}

/** Get the N most recent badges. */
export async function getRecent(n: number = 10): Promise<BadgeHistoryEntry[]> {
  const entries = await getAll();
  return entries.slice(0, n);
}

/** Get all stored badge entries. */
async function getAll(): Promise<BadgeHistoryEntry[]> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return (stored[STORAGE_KEY] as BadgeHistoryEntry[] | undefined) ?? [];
}
