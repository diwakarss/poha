export const API_BASE = import.meta.env?.VITE_API_BASE || "https://poha.ink";
export const BADGE_DOMAIN = new URL(API_BASE).host;
