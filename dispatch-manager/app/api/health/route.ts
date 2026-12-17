import { NextResponse } from "next/server";
import { getModel } from "@/lib/gemini";

export const dynamic = "force-dynamic";

/** 設定画面用: AIが使える状態か（キーの値は返さない） */
export async function GET() {
  return NextResponse.json({ aiReady: Boolean(process.env.GEMINI_API_KEY), model: getModel() });
}
