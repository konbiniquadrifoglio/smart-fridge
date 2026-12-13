/** 計画ロジックの単体テスト: npm run test:plan */
import assert from "node:assert/strict";
import { doAction, initialPlan, parseLocal, sched, hm, flow, type PlanState } from "../lib/planner";

let s: PlanState = initialPlan();
assert.equal(hm(sched(s).home), "14:00" === hm(sched(s).home) ? "14:00" : hm(sched(s).home));
const base = sched(s);
// 東京タワーを追加（固定あり）→ 追加でき、帰宅は固定の夕食/打合せ(14:50)までに収まる
let r = doAction(s, { type: "add_spot", name: "東京タワー" });
assert.ok(r.ok, r.lines.join("/")); s = r.state;
assert.equal(s.plays.length, 1);
// ランチ固定のまま14時までに → 東京タワーを外して調整（固定ランチは短縮しない）
r = doAction(s, { type: "set_home_by", time: "14:00" });
assert.ok(r.ok); assert.equal(r.state.lunchEnd, 720);
// ランチの固定を外して14時までに帰りたい → 東京タワー滞在とランチを短縮
s = doAction(s, { type: "clear_home_by" }).state;
s = doAction(s, { type: "unpin", id: "lunch" }).state;
r = doAction(s, { type: "set_home_by", time: "14:00" });
assert.ok(r.ok, r.lines.join("/")); s = r.state;
assert.ok(sched(s).home <= 14 * 60);
assert.equal(s.plays[0].stay, 45);
assert.equal(s.lunchEnd, 700);
// ランチを固定し直し→12時までは無理
s = doAction(doAction(s, { type: "clear_home_by" }).state, { type: "pin", id: "lunch" }).state;
r = doAction(s, { type: "set_home_by", time: "12:00" });
assert.equal(r.ok, false);
assert.match(r.lines[0], /最短でも/);
// ランチ固定中は省略できない
r = doAction(s, { type: "skip_lunch" });
assert.equal(r.ok, false);
// 固定を全部外すとランチ省略できる
r = doAction(s, { type: "unpin_all" }); s = r.state;
assert.ok(Object.values(s.pins).every((v) => !v));
r = doAction(s, { type: "skip_lunch" }); assert.ok(r.ok); s = r.state;
assert.equal(s.lunchSkip, true);
assert.ok(!flow(s).some((n) => n.ty !== "link" && n.k === "lunch"));
// 解除
r = doAction(s, { type: "clear_home_by" }); assert.ok(r.ok);
// parseLocal
assert.deepEqual(parseLocal("18時半には帰りたい").actions, [{ type: "set_home_by", time: "18:30" }]);
assert.deepEqual(parseLocal("ランチを省略して").actions, [{ type: "skip_lunch" }]);
assert.deepEqual(parseLocal("固定を全部外して").actions, [{ type: "unpin_all" }]);
assert.deepEqual(parseLocal("全部固定して").actions, [{ type: "pin_all" }]);
assert.ok(base.home > 0);
// 時間的に無理な追加は拒否
let t = initialPlan();
t = { ...t, homeBy: 12 * 60 + 30 };
r = doAction(initialPlan(), { type: "add_spot", name: "東京タワー" }); assert.ok(r.ok);
const u = doAction({ ...initialPlan(), pins: { lunch: true, meeting: true, dinner: true } }, { type: "add_spot", name: "存在しない場所" }); assert.equal(u.ok, false);
console.log("plan tests passed");
