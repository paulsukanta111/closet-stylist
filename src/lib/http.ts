import "server-only";
import { NextResponse } from "next/server";
import { StylistError } from "./stylist";

export function bad(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function errorResponse(err: unknown) {
  if (err instanceof StylistError) {
    return NextResponse.json({ error: err.message }, { status: 422 });
  }
  console.error(err);
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err && "message" in err
        ? String((err as { message: unknown }).message)
        : "Something went wrong.";
  return NextResponse.json({ error: message }, { status: 500 });
}
