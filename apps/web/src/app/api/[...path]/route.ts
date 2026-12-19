import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function jsonNotFound() {
  return NextResponse.json(
    { error: "not_found", message: "Unknown API route." },
    { status: 404 },
  );
}

export const GET = jsonNotFound;
export const POST = jsonNotFound;
export const PUT = jsonNotFound;
export const PATCH = jsonNotFound;
export const DELETE = jsonNotFound;
export const HEAD = jsonNotFound;
export const OPTIONS = jsonNotFound;
