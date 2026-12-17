import { handlers } from "@/auth";

/** Auth handlers + Resend/Drizzle adapter need Node (not Edge). */
export const runtime = "nodejs";

export const { GET, POST } = handlers;
