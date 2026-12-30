import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { webEnv } from "@/lib/env";

export async function POST() {
  const headersList = await headers();
  const cookie = headersList.get("cookie") ?? "";
  const origin = headersList.get("origin");

  // Better Auth refuses to sign out without the Origin and a JSON body
  try {
    const res = await fetch(`${webEnv.CELLARBOSS_SERVER}/api/auth/sign-out`, {
      method: "POST",
      headers: {
        cookie,
        "Content-Type": "application/json",
        ...(origin && { origin }),
      },
      body: "{}",
    });

    if (!res.ok) {
      console.error(`Backend refused to sign out: ${res.status}`);
    }
  } catch (err: unknown) {
    console.error("Could not reach the backend to sign out", err);
  }

  // Always sign this browser out, even if the backend call failed
  const response = NextResponse.json({ success: true });
  response.cookies.delete("better-auth.session_token");
  return response;
}
