import { verifyModel } from "./model-check.mjs";

const initial = {
  doc: 0,
  versions: 0,
  committed: 0,
  tabs: ["A", "B"].map(() => ({ phase: "new", base: 0, save: "idle" })),
};

function* transitions(state, mode) {
  const locked = state.tabs.some(({ phase }) => phase === "editing" || phase === "closing");
  for (const [index, tab] of state.tabs.entries()) {
    const name = index === 0 ? "A" : "B";
    const edit = 1 << index;
    const next = tab.base | edit;
    const step = (label, change, disk = {}) => [
      `标签页 ${name} ${label}`,
      { ...state, ...disk, tabs: state.tabs.map((value, i) => i === index ? { ...value, ...change } : value) },
    ];

    if (tab.phase === "new") {
      if (!locked || mode === "without-lock") yield step("打开并读取存档", { phase: "editing", base: state.doc });
      yield step("打开临时副本", { phase: "temporary" });
    }
    if (tab.phase === "temporary") {
      yield step("修改临时副本并关闭", { phase: "closed" });
    }
    if (tab.phase === "editing") {
      if (tab.save === "idle") yield step("提交保存请求", { save: "pending" });
      const saving = tab.save === "pending" || tab.save === "doc-written";
      yield step("关闭编辑器", { phase: saving ? "closing" : "closed" });
    }
    if (tab.phase === "closing" && (tab.save === "idle" || tab.save === "saved")) {
      yield step("保存队列清空后释放锁", { phase: "closed" });
    }
    if (tab.save === "pending" && mode === "split-save") {
      yield step("单独写入正文", { save: "doc-written" }, { doc: next });
    }
    if (tab.save === "doc-written") {
      yield step("版本写入失败", { save: "idle" });
      yield step("写入版本并完成保存", { save: "saved" }, { versions: next, committed: state.committed | edit });
    }
    if (tab.save === "pending" && mode !== "split-save") {
      yield step("事务失败，保留上次存档", { save: "idle" });
      yield step("事务提交正文和版本", { save: "saved" }, { doc: next, versions: next, committed: state.committed | edit });
    }
  }
}

function check(state) {
  if (state.tabs.some(tab => tab.save === "doc-written")) return;
  if (state.doc !== state.versions) {
    return "写入失败后出现半份存档";
  }
  if ((state.doc & state.committed) !== state.committed) {
    return "已保存的修改被覆盖";
  }
}

const historical = {
  "without-lock": "已保存的修改被覆盖",
  "split-save": "写入失败后出现半份存档",
};

verifyModel({ name: "保存", initial, transitions, check, historical });
