"use client";
/** 絵文字のかわりに使うピクトグラム（単色の線・図形アイコン） */
import {
  Baby, Beef, Camera, Carrot, Cat, ChefHat, ClipboardPen, Dog, Milk, Refrigerator, ShoppingCart, Snowflake, Soup, CircleCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Category } from "@/lib/types";
import type { LogType } from "@/lib/types";

export const AVATAR_KEYS = ["person", "woman", "man", "girl", "boy", "grandma", "grandpa", "child", "baby", "chef", "dog", "cat"] as const;
export type AvatarKey = (typeof AVATAR_KEYS)[number];

/** 以前の絵文字データも、対応するピクトグラムとして表示する */
const LEGACY: Record<string, AvatarKey> = {
  "🧑": "person", "👩": "woman", "👨": "man", "👧": "girl", "👦": "boy", "👵": "grandma", "👴": "grandpa",
  "🧒": "child", "👶": "baby", "🧑‍🍳": "chef", "🐶": "dog", "🐱": "cat",
};
export function avatarKey(v: string | undefined): AvatarKey {
  if (!v) return "person";
  if (v.startsWith("p:")) {
    const k = v.slice(2) as AvatarKey;
    return AVATAR_KEYS.includes(k) ? k : "person";
  }
  return LEGACY[v] ?? "person";
}
export const avatarValue = (k: AvatarKey) => `p:${k}`;
export const nextAvatar = (v: string) => avatarValue(AVATAR_KEYS[(AVATAR_KEYS.indexOf(avatarKey(v)) + 1) % AVATAR_KEYS.length]);

const Head = () => <circle cx="12" cy="4.6" r="2.6" />;
const Man = () => (
  <>
    <Head />
    <path d="M8 9.5h8a1.2 1.2 0 0 1 1.2 1.2V16h-2.2v6h-2.4v-6h-1.2v6H9v-6H6.8v-5.3A1.2 1.2 0 0 1 8 9.5z" />
  </>
);
const Woman = () => (
  <>
    <Head />
    <path d="M9.6 9.5h4.8a1.2 1.2 0 0 1 1.1.8L18.4 17h-3.1V22h-1.9v-5h-2.8v5H8.7v-5H5.6l2.9-6.7a1.2 1.2 0 0 1 1.1-.8z" />
  </>
);
const Person = () => (
  <>
    <Head />
    <path d="M5.5 21.5v-3.2A5.8 5.8 0 0 1 11.3 12.5h1.4a5.8 5.8 0 0 1 5.8 5.8v3.2z" />
  </>
);
const Small = ({ children }: { children: React.ReactNode }) => <g transform="translate(2.4 5) scale(.8)">{children}</g>;
const Cane = () => <path d="M21 11.6a1.6 1.6 0 0 0-3.2 0M19.4 11.6V22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />;

/** 家族のアイコン（ピクトグラム）。色は文字色に従う */
export function Avatar({ value, className = "h-8 w-8" }: { value?: string; className?: string }) {
  const k = avatarKey(value);
  const lucide: Partial<Record<AvatarKey, LucideIcon>> = { baby: Baby, chef: ChefHat, dog: Dog, cat: Cat };
  const L = lucide[k];
  if (L) return <L className={className} strokeWidth={1.8} aria-hidden />;
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      {k === "man" && <Man />}
      {k === "woman" && <Woman />}
      {k === "person" && <Person />}
      {k === "boy" && <Small><Man /></Small>}
      {k === "girl" && <Small><Woman /></Small>}
      {k === "child" && <Small><Person /></Small>}
      {k === "grandpa" && (<><Man /><Cane /></>)}
      {k === "grandma" && (<><Woman /><Cane /></>)}
    </svg>
  );
}

const CAT_ICON: Record<Category, LucideIcon> = {
  "肉・魚": Beef,
  "野菜・果物": Carrot,
  "乳製品・卵": Milk,
  "調味料・その他": Soup,
};
export function CategoryIcon({ category, className = "h-8 w-8" }: { category: Category; className?: string }) {
  const I = CAT_ICON[category] ?? Soup;
  return <I className={className} strokeWidth={1.8} aria-hidden />;
}

const LOG_ICONS: Record<LogType, LucideIcon> = {
  shop_added: ClipboardPen,
  bought: ShoppingCart,
  fridge_added: Refrigerator,
  fridge: Refrigerator,
  used_up: CircleCheck,
  frozen: Snowflake,
};
export function LogIcon({ type, className = "h-6 w-6" }: { type: LogType; className?: string }) {
  const I = LOG_ICONS[type] ?? Refrigerator;
  return <I className={className} strokeWidth={1.8} aria-hidden />;
}

export { Refrigerator, Camera, ShoppingCart };
