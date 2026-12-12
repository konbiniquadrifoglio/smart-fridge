"use client";
import { useState } from "react";
import { Check, Pencil, Plus, Settings, Trash2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import ConfigSheet from "./ConfigSheet";
import { Avatar, nextAvatar } from "./Pict";


export default function UserPicker({ firstTime }: { firstTime: boolean }) {
  const { data, currentUser, selectUser, closePicker, addMember, updateMember, removeMember } = useStore();
  const [editing, setEditing] = useState(false);
  const [cfgOpen, setCfgOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState("p:girl");

  return (
    <div className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-cream px-5 pb-10 pt-safe">
      <div className="mx-auto w-full max-w-md">
        <div className="flex items-center justify-between pt-6">
          <h1 className="text-3xl tracking-wide text-leaf-600">使う人を選んでね</h1>
          {!firstTime && currentUser && (
            <button onClick={closePicker} aria-label="閉じる" className="grid h-12 w-12 place-items-center rounded-full bg-stone-200">
              <X className="h-6 w-6" />
            </button>
          )}
        </div>
        <p className="mt-2 text-base text-stone-600">
          {editing ? "アイコンをタップで変更、名前を書き換えられます。ゴミ箱で削除できます。" : "ログインは要りません。この端末が覚えておきます。"}
        </p>

        <div className="mt-6 flex flex-col gap-4">
          {data.members.map((m) =>
            editing ? (
              <div key={m.id} className="flex items-center gap-3 rounded-lg border-2 border-stone-200 bg-white p-3">
                <button
                  onClick={() => updateMember(m.id, { emoji: nextAvatar(m.emoji) })}
                  className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-leaf-50 text-leaf-700"
                  aria-label="アイコンを変える"
                >
                  <Avatar value={m.emoji} className="h-10 w-10" />
                </button>
                <input
                  value={m.name}
                  onChange={(e) => updateMember(m.id, { name: e.target.value })}
                  maxLength={10}
                  className="h-14 min-w-0 flex-1 rounded-xl border-2 border-stone-300 px-3 text-xl  outline-none focus:border-leaf-500"
                />
                {data.members.length > 1 && (
                  <button
                    onClick={() => {
                      if (confirm(`「${m.name}」を削除しますか？\n（この人が登録した食材や買い物は消えません）`)) removeMember(m.id);
                    }}
                    className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600 active:bg-red-100"
                    aria-label={`${m.name}を削除`}
                  >
                    <Trash2 className="h-6 w-6" />
                  </button>
                )}
              </div>
            ) : (
              <button
                key={m.id}
                onClick={() => selectUser(m.id)}
                className={`flex h-24 items-center gap-5 rounded-lg border-2 px-6 text-left shadow-sm active:scale-[0.98] ${
                  currentUser?.id === m.id ? "border-leaf-600 bg-leaf-50" : "border-gold/30 bg-[#fffdfa]"
                }`}
              >
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-leaf-50 text-leaf-700"><Avatar value={m.emoji} className="h-9 w-9" /></span>
                <span className="flex-1 text-2xl ">{m.name}</span>
                {currentUser?.id === m.id && <Check className="h-8 w-8 text-leaf-600" />}
              </button>
            )
          )}

          {editing && (
            <div className="flex items-center gap-3 rounded-lg border-2 border-dashed border-leaf-500 bg-white p-3">
              <button
                onClick={() => setNewEmoji(nextAvatar(newEmoji))}
                className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-leaf-50 text-leaf-700"
                aria-label="アイコンを変える"
              >
                <Avatar value={newEmoji} className="h-10 w-10" />
              </button>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="名前（例：おばあちゃん）"
                maxLength={10}
                className="h-14 min-w-0 flex-1 rounded-xl border-2 border-stone-300 px-3 text-lg outline-none focus:border-leaf-500"
              />
              <button
                onClick={() => {
                  addMember(newName, newEmoji);
                  setNewName("");
                }}
                disabled={!newName.trim()}
                className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-leaf-600 text-white disabled:opacity-40"
                aria-label="家族を追加"
              >
                <Plus className="h-7 w-7" />
              </button>
            </div>
          )}
        </div>

        <button
          onClick={() => setEditing(!editing)}
          className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-full border-2 border-stone-300 bg-white text-lg  text-stone-700"
        >
          {editing ? <Check className="h-5 w-5" /> : <Pencil className="h-5 w-5" />}
          {editing ? "できた" : "名前を変える・家族を追加"}
        </button>
        {process.env.SF_TARGET !== "artifact" && !editing && (
          <button onClick={() => setCfgOpen(true)} className="mt-4 w-full text-center text-base text-leaf-600 underline">
            <Settings className="mr-1 inline h-4 w-4 align-text-bottom" />共有・AI読み取りの設定
          </button>
        )}
        {cfgOpen && <ConfigSheet onClose={() => setCfgOpen(false)} />}
      </div>
    </div>
  );
}
