/** 実カレンダー向け計画ロジックの単体テスト: npm run test:live-plan */
import assert from "node:assert/strict";
import { doLive, initialLive, layout, isPinned, type LCtx, type LiveState } from "../lib/livePlan";

const H = (h: number, m = 0) => h * 60 + m;
const c: LCtx = {
  now: H(9), homeTravel: 30,
  evts: [
    { id: "a", title: "打合せ", start: H(10), end: H(11) },
    { id: "b", title: "面談", start: H(13), end: H(14) },
    { id: "c", title: "資料づくり", start: H(15), end: H(17) },
  ],
  cands: [{ n: "珈琲店", how: "徒歩5分", stay: 40, walk: 5 }, { n: "大きな公園", how: "徒歩10分", stay: 120, walk: 10 }],
};
let s: LiveState = initialLive("2026-01-01");
assert.equal(layout(c, s).homeAt, H(17, 30));
assert.ok(c.evts.every((e) => isPinned(s, e.id)));

// 予定の隙間に追加できる
let r = doLive(c, s, { type: "add_spot", name: "珈琲店" }); assert.ok(r.ok, r.lines.join()); s = r.state;
const L = layout(c, s); const play = L.items.find((x) => x.ty === "play")!;
assert.ok(play.t >= H(9) && (play as { end: number }).end <= H(10), "朝の隙間(9:00-10:00)に収まる");
// 入らない（隙間が足りない）ものは断る
r = doLive(c, s, { type: "add_spot", name: "大きな公園" });
assert.equal(r.ok, true, "最後の予定の後ろには入る"); // 最終ギャップは無制限
s = r.state; assert.ok(layout(c, s).homeAt > H(17, 30));
// 17時に帰りたい → 固定のままでは不可
r = doLive(c, s, { type: "set_home_by", time: "17:00" }); assert.equal(r.ok, false); assert.match(r.lines[0], /最短でも/);
// 固定なしにすれば再編成できる（公園は外れ、資料づくりは短縮/見送り）
s = doLive(c, s, { type: "unpin", id: "資料" }).state;
assert.equal(isPinned(s, "c"), false);
r = doLive(c, s, { type: "set_home_by", time: "16:30" }); assert.ok(r.ok, r.lines.join()); s = r.state;
assert.ok(layout(c, s).homeAt <= H(16, 30));
assert.ok(r.lines.some((l) => /資料づくり|公園/.test(l)));
// 固定し直そうとすると断られる
r = doLive(c, s, { type: "pin", id: "c" }); assert.equal(r.ok, false);
// 解除すると元に戻る
r = doLive(c, s, { type: "clear_home_by" }); assert.ok(r.ok);
// 全部固定／全部解除
assert.ok(doLive(c, initialLive("x"), { type: "unpin_all" }).ok);
console.log("live plan tests passed");

// 朝の隙間に入れた遊び先は、夕方の予定を見送る調整では外されない
{
  let s2 = initialLive("d");
  s2 = doLive(c, s2, { type: "add_spot", name: "珈琲店" }).state;
  s2 = doLive(c, s2, { type: "unpin", id: "c" }).state;
  const r2 = doLive(c, s2, { type: "set_home_by", time: "16:30" });
  assert.ok(r2.ok, r2.lines.join());
  assert.equal(r2.state.plays.length, 1, "珈琲店は残る");
  assert.ok(r2.state.skipped.includes("c"));
}
console.log("live plan tests (2) passed");
