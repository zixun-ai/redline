import assert from "node:assert/strict";

function explore(initial, transitions, check, mode) {
  const queue = [{ state: initial, trace: [] }];
  const visited = new Set([JSON.stringify(initial)]);
  for (const { state, trace } of queue) {
    const error = check(state);
    if (error) return { error, trace };
    for (const [event, next] of transitions(state, mode)) {
      const key = JSON.stringify(next);
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ state: next, trace: [...trace, event] });
    }
  }
  return { states: visited.size };
}

export function verifyModel({ name, initial, transitions, check, historical }) {
  const requested = process.argv[2];
  if (requested !== undefined) {
    assert.ok(requested === "current" || Object.hasOwn(historical, requested),
      `指定 current 或 ${Object.keys(historical).join("、")}。`);
  }
  const modes = requested === undefined ? [...Object.keys(historical), "current"] : [requested];
  for (const mode of modes) {
    const result = explore(initial, transitions, check, mode);
    const trace = result.trace?.join(" → ");
    if (requested === undefined && Object.hasOwn(historical, mode)) {
      assert.equal(result.error, historical[mode], `历史模型 ${mode} 必须复现 ${historical[mode]}`);
      console.log(`复现历史错误：${result.error}。 ${trace}`);
    } else if (result.error) {
      console.error(`${result.error}。 ${trace}`);
      process.exitCode = 1;
    } else {
      console.log(`${name}模型通过。检查了 ${result.states} 个可达状态。`);
    }
  }
}
