import { z } from "zod";

export const ProofKindSchema = z.enum(["screenshot", "link", "honour"]);
export type ProofKind = z.infer<typeof ProofKindSchema>;

/** Base trust weights by proof kind (server applies late half-weight). */
export const PROOF_TRUST: Record<ProofKind, number> = {
  screenshot: 1.0,
  link: 0.75,
  honour: 0.4,
};

export const DidItInputSchema = z.object({
  cityId: z.string().uuid().optional(),
});

export const ProofSubmitSchema = z
  .object({
    kind: ProofKindSchema,
    linkUrl: z.string().url().optional(),
    /** Hex sha256 of screenshot bytes (client-resized). Required for screenshot. */
    sha256: z
      .string()
      .regex(/^[a-f0-9]{64}$/i)
      .optional(),
    /** 16-char hex perceptual hash (optional; used for near-dupe detection). */
    phash: z
      .string()
      .regex(/^[a-f0-9]{16}$/i)
      .optional(),
    /** S3 object key from the presign → PUT flow. Required for screenshot. */
    storageKey: z.string().min(8).max(512).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.kind === "link" && !val.linkUrl) {
      ctx.addIssue({ code: "custom", message: "linkUrl required for link proofs", path: ["linkUrl"] });
    }
    if (val.kind === "screenshot" && !val.sha256) {
      ctx.addIssue({ code: "custom", message: "sha256 required for screenshot proofs", path: ["sha256"] });
    }
    if (val.kind === "screenshot" && !val.storageKey) {
      ctx.addIssue({
        code: "custom",
        message: "storageKey required for screenshot proofs (presign upload first)",
        path: ["storageKey"],
      });
    }
    if (val.kind === "honour" && (val.linkUrl || val.sha256 || val.storageKey)) {
      ctx.addIssue({ code: "custom", message: "honour proofs must not include media", path: ["kind"] });
    }
  });

export const ProofPresignSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  byteSize: z.number().int().positive().max(8_000_000),
  sha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/i),
});

export type ProofPresign = z.infer<typeof ProofPresignSchema>;

export type ProofSubmit = z.infer<typeof ProofSubmitSchema>;

export function baseTrustWeight(kind: ProofKind): number {
  return PROOF_TRUST[kind];
}

export function effectiveTrustWeight(kind: ProofKind, late: boolean): number {
  const base = baseTrustWeight(kind);
  return late ? base * 0.5 : base;
}

/** Hamming distance between equal-length hex strings (nibble-wise as bits). */
export function hexHammingDistance(a: string, b: string): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    const x = parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16);
    dist += bitCount(x);
  }
  return dist;
}

function bitCount(n: number): number {
  let c = 0;
  let v = n;
  while (v) {
    c += v & 1;
    v >>= 1;
  }
  return c;
}

/** Near-duplicate if hamming distance ≤ threshold (default 5 of 64 bits for 16 hex chars). */
export function isNearDuplicatePhash(
  a: string,
  b: string,
  threshold = 5,
): boolean {
  return hexHammingDistance(a.toLowerCase(), b.toLowerCase()) <= threshold;
}
