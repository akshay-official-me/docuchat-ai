import type { Scored } from "./retrieve";

export type Page = { page?: number; text: string };
export type Summary = { summary: string; points: string[]; faq: { q: string; a: string }[]; kind: "extractive" | "ai" };
export type StoredDoc = { id: string; name: string; folder: string; tags: string[]; pages: Page[]; addedAt: number; origin?: string; summary?: Summary };
export type Confidence = { level: "high" | "medium" | "low" | "none"; coverage: number };
export type Turn = {
  id: number; at?: number; q: string; a: string; sources: Scored[]; state: "streaming" | "done" | "error";
  note?: string; active?: number; confidence?: Confidence; followUps?: string[];
  stopped?: boolean; notFound?: boolean; extractive?: boolean; compare?: { a: string; b: string };
};
