import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cfg } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const c = cfg();
  if (!c.googleClientId) return NextResponse.redirect(new URL("/settings?error=no_client", req.url));
  const state = randomBytes(16).toString("hex");
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: c.googleClientId,
    redirect_uri: `${c.appUrl || req.nextUrl.origin}/api/auth/callback`,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/gmail.readonly",
    access_type: "offline",
    prompt: "consent",
    state,
  }).toString();
  const res = NextResponse.redirect(u);
  res.cookies.set("oauth_state", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 });
  return res;
}
