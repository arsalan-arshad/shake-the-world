import { z } from "zod";

/** Public handle: lowercase letters, digits, underscore; 3–24 chars. */
export const HandleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, "Handle must be 3–24 chars: a-z, 0-9, _");

export const ProfileUpdateSchema = z.object({
  handle: HandleSchema.optional(),
  name: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .optional()
    .nullable(),
  cityId: z.string().uuid().optional().nullable(),
  /** Rules acceptance at onboarding (must be true when finishing). */
  rulesAccepted: z.boolean().optional(),
});

export type ProfileUpdateInput = z.infer<typeof ProfileUpdateSchema>;

export function profileComplete(input: {
  handle: string | null | undefined;
  cityId: string | null | undefined;
}): boolean {
  return Boolean(input.handle?.trim() && input.cityId?.trim());
}
