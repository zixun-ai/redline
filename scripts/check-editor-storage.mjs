import { globSync, readFileSync } from "node:fs";

const storageModule = "src/lib/persistence.ts";
const editorStorage = /\bindexedDB\b|\bredline\.editor\b|\bredline\.(?:doc|threads|versions|job)\.v1\b/;
const files = globSync(["src/**/*.ts", "src/**/*.tsx"])
  .map(file => file.replaceAll("\\", "/"))
  .filter(file => !/\.test\.tsx?$/.test(file));
if (files.length === 0) throw new Error("在仓库根目录运行保存边界检查。");

for (const file of files.sort()) {
  if (file === storageModule) continue;
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    const match = line.match(editorStorage);
    if (!match) continue;
    console.error(`${file}:${index + 1}: ${match[0]} 归 ${storageModule} 管理。通过 runEditorSession 获取编辑会话，并仅在持久会话中调用 store.save。`);
    process.exitCode = 1;
  }
}
