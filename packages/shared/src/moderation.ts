import { z } from "zod";
import { CONFIG } from "./config.js";

export const ReportTargetTypeSchema = z.enum([
  "user",
  "fan_wall",
  "proposal",
  "target",
  "proof",
]);
export type ReportTargetType = z.infer<typeof ReportTargetTypeSchema>;

export const ReportCreateSchema = z.object({
  targetType: ReportTargetTypeSchema,
  targetId: z.string().min(1).max(128),
  reason: z.string().trim().min(3).max(500),
});

export type ReportCreateInput = z.infer<typeof ReportCreateSchema>;

export const TaskProposalCreateSchema = z.object({
  title: z.string().trim().min(3).max(120),
  summary: z.string().trim().min(8).max(600),
  platform: z.enum(["instagram", "tiktok", "x", "other"]),
  deepLink: z.string().url().max(500),
});

export type TaskProposalCreateInput = z.infer<typeof TaskProposalCreateSchema>;

export const SpotCheckDecisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  notes: z.string().trim().max(500).optional(),
});

export type SpotCheckDecisionInput = z.infer<typeof SpotCheckDecisionSchema>;

export function clampTrust(score: number): number {
  return Math.min(CONFIG.trust.max, Math.max(CONFIG.trust.min, score));
}

/** Case-insensitive whole-word / substring keyword hit. */
export function findBannedKeyword(
  text: string,
  keywords: string[],
): string | null {
  const hay = text.toLowerCase();
  for (const raw of keywords) {
    const k = raw.trim().toLowerCase();
    if (!k) continue;
    if (hay.includes(k)) return raw;
  }
  return null;
}
