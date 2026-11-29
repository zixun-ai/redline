import { CLOSED, dialogs } from "../src/lib/dialogs.ts";
import { verifyModel } from "./model-check.mjs";

const actions = [
  { kind: "comment", targetId: "item", text: "修改" },
  { kind: "reply", threadId: "thread", text: "继续" },
  { kind: "retry", threadId: "thread", messageId: "message" },
];
const initial = { phase: "ready", flow: CLOSED, action: null, verified: false, sent: [] };
const lostAction = "验证 Key 后没有恢复原操作";

function* transitions(state, mode) {
  const step = (event, next) => [event, { ...state, ...next }];
  if (state.phase === "ready") {
    for (const action of actions) {
      const event = mode === "forget-action" ? { type: "open", name: "key" } : { type: "actionNeedsKey", action };
      yield step(`提交 ${action.kind}`, { phase: "key", action: action.kind, flow: dialogs(state.flow, event) });
    }
  }
  if (state.phase === "key") {
    yield step("取消验证", { phase: "settling", flow: dialogs(state.flow, { type: "keyClosed" }) });
    yield step("验证成功", {
      phase: "settling", verified: true, flow: dialogs(state.flow, { type: "keySaved", key: "fixture" }),
    });
  }
  if (state.phase === "settling" || state.phase === "settled") {
    const { flow } = state;
    if (state.verified && flow.open === null && flow.pending) {
      yield step("发送排队的操作并清除它", {
        phase: "settled", flow: dialogs(flow, { type: "resumed" }), sent: [...state.sent, flow.pending.kind],
      });
    } else {
      yield step("处理待发操作", { phase: "settled" });
    }
  }
}

function check(state) {
  if (state.phase !== "settled") return;
  if (!state.verified && state.sent.length) return "取消验证后仍发送了操作";
  if (state.verified && !state.sent.length) return lostAction;
  if (state.verified && (state.sent.length !== 1 || state.sent[0] !== state.action)) return "原操作被重复发送或替换";
}

verifyModel({
  name: "Key 验证",
  initial,
  transitions,
  check,
  historical: { "forget-action": lostAction },
});
