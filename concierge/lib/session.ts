import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cfg } from "./env";

export const SESSION_COOKIE = "concierge_session";
const key = () => createHash("sha256").update(cfg().sessionSecret || "dev-only-insecure-secret").digest();

export function seal(payload: object): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(JSON.stringify(payload), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64url");
}
export function unseal<T>(v: string): T | null {
  try {
    const b = Buffer.from(v, "base64url");
    const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}
/** ブラウザのセッションからGoogleのリフレッシュトークンを取り出す */
export async function sessionRefreshToken(): Promise<string | undefined> {
  const v = (await cookies()).get(SESSION_COOKIE)?.value;
  return v ? unseal<{ rt: string }>(v)?.rt : undefined;
}
export const cookieOpts = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 180,
};
