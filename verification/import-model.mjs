import { verifyModel } from "./model-check.mjs";

const initial = {
  dialog: "open",
  reads: ["new", "new"],
  active: null,
  latestIntent: null,
  typed: false,
  draft: "initial",
  expectedDraft: "initial",
};

function* transitions(state, mode) {
  const step = (event, next) => [event, { ...state, ...next }];
  const read = (index, phase) => state.reads.map((value, i) => i === index ? phase : value);

  if (state.dialog === "open") {
    yield step("关闭导入框", { dialog: "closed", active: null, latestIntent: null });
  }
  if (state.dialog === "closed") yield step("重开导入框", { dialog: "reopened" });
  if (state.dialog !== "closed" && !state.typed) {
    yield step("输入新草稿", {
      typed: true, active: mode === "keep-old-read" ? state.active : null, latestIntent: "typed",
      draft: "typed", expectedDraft: "typed",
    });
  }

  for (const [index, phase] of state.reads.entries()) {
    const file = `文件 ${index + 1}`;
    if (phase === "new" && state.dialog !== "closed" && state.active === null) {
      yield step(`开始读取 ${file}`, { reads: read(index, "pending"), active: file, latestIntent: file });
    }
    if (phase === "pending") {
      yield step(`${file} 读取完成`, {
        reads: read(index, "done"),
        active: state.active === file ? null : state.active,
        draft: state.active === file ? file : state.draft,
        expectedDraft: state.latestIntent === file ? file : state.expectedDraft,
      });
    }
  }
}

const staleFile = "过期文件覆盖新草稿";
const check = state => state.draft === state.expectedDraft ? undefined : staleFile;

verifyModel({
  name: "导入",
  initial,
  transitions,
  check,
  historical: { "keep-old-read": staleFile },
});
