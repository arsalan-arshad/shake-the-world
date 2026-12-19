import { NextResponse } from "next/server";
import { isUuid } from "@stw/shared";

/** Reject non-UUID path ids before they hit a Postgres uuid column (which 500s). */
export function invalidRoundIdResponse(id: string) {
  if (isUuid(id)) return null;
  return NextResponse.json(
    { error: "invalid_round_id", message: "Round id must be a UUID." },
    { status: 400 },
  );
}
