import { NextRequest, NextResponse } from "next/server";
import { cfg } from "@/lib/env";
import { cookieOpts, seal, SESSION_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const c = cfg();
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const saved = req.cookies.get("oauth_state")?.value;
  const back = (q: string) => NextResponse.redirect(new URL(`/settings?${q}`, c.appUrl || req.nextUrl.origin));
  if (!code || !state || state !== saved) return back("error=state");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: c.googleClientId,
      client_secret: c.googleClientSecret,
      redirect_uri: `${c.appUrl || req.nextUrl.origin}/api/auth/callback`,
      grant_type: "authorization_code",
    }),
  });
  const j = (await r.json()) as { refresh_token?: string };
  if (!r.ok || !j.refresh_token) return back("error=token");
  const res = back("connected=1");
  res.cookies.set(SESSION_COOKIE, seal({ rt: j.refresh_token }), cookieOpts);
  res.cookies.delete("oauth_state");
  return res;
}
