---
name: verify-redline-invariants
description: 修改 Redline 多标签页会话、IndexedDB 保存、导入任务或 Key 验证续接时，运行有限状态模型和真实 Chrome 回归。
---

# 验证 Redline 状态约束

## 保存约束

在仓库根目录运行 `node verification/storage-model.mjs`。模型必须找出两个历史反例。当前模型必须通过全部可达状态。分别传入 `without-lock` 或 `split-save`，可重跑单个历史反例。两条命令均应退出 1。

- `without-lock` 对应 `f6a548e^`。打开 A 和 B。A 改姓名并保存。B 从旧副本改邮箱并保存。A 的姓名消失。
- `split-save` 对应 `5366e0e^`。保存正文后，写入版本失败。重开时载入了新正文和旧版本。

模型枚举两个标签页的事件顺序。每页有一处独立修改。事件覆盖打开、临时编辑、保存、失败、再次保存和关闭。两个记录代表一次应一起提交的修改。模型用一位标记每页的修改，并记录已经提交的修改。模型假定浏览器兑现 Web Lock 和 IndexedDB 的事务语义。模型不模拟浏览器崩溃、多个不同文档或具体迁移数据。

### 验证实际应用

```sh
npm run build
node e2e/regressions.mjs tabs saving
node e2e/audit-regressions.mjs partial_save legacy_migration migration_write_failure
```

这些检查使用真实 Chrome 和 IndexedDB。它们从界面修改简历并读取持久数据。`partial_save` 在实际事务的第二次写入请求处注入错误，然后核对上次完整存档。要验证它能捕获旧式半份存档，在独立工作树中临时删除 `editWithLock` 写入异常分支里的 `tx.abort()`。重新构建。用 `REDLINE_HTML` 指定该构建运行 `partial_save`。断言应报告先写入的记录未回滚。还原变更后用正常构建再跑一次。

用 `git show 'f6a548e^:Redline.html'` 提取旧版，用 `REDLINE_HTML` 指向它并运行 `node e2e/regressions.mjs tabs`。第二页仍加载编辑器时，检查应报错。

### 对照实现

- `src/components/EditorSession.tsx` 的效果清理会取消会话。
- `src/lib/persistence.ts` 的 `runEditorSession` 持锁进入 `editWithLock`。关闭时等待保存队列。`editTemporarily` 没有保存入口。
- `editWithLock` 在同一个 IndexedDB 事务中写入变化的记录，提交后才推进已保存状态。

保存模型已与 `22c0106` 对照。改动这些函数后，重新核对模型事件与代码的原子边界。运行模型、历史反例与 Chrome 回归后，再更新对照提交。维护模型时可用 `/maintain-formal-verification-skill`。

## 导入草稿

运行 `node verification/import-model.mjs`。检查器枚举两次文件读取、一次手动输入和一次关闭重开的先后顺序。旧文件可以继续完成，但不能覆盖较新的草稿。`keep-old-read` 应退出 1，并给出读取文件、输入草稿、旧文件读完的反例。此模型只覆盖文件读取，不模拟 AI 响应。

`src/components/Dialogs.tsx` 的 `ImportDialog` 在手动输入后取消当前文件读取。只有仍占用任务位置的操作可以回写。`keep-old-read` 对应取消前的旧实现。导入模型已与 `261d85b` 对照。修改任务身份或取消策略后，重新核对模型并更新提交号。

```sh
npm run build
node e2e/regressions.mjs import importDraft
node e2e/ai-upgrades.mjs streaming_import
```

将 `REDLINE_HTML` 指向从 `3f68184:Redline.html` 提取的旧文件。只运行 `node e2e/regressions.mjs importDraft`。该检查必须报出旧内容覆盖了新草稿。正常构建还应允许用户继续导入下一个文件。

## Key 验证后续接操作

运行 `node --experimental-strip-types verification/key-resume-model.mjs`。模型直接运行 `src/lib/dialogs.ts` 的 `dialogs`。对新批注、追问和重试，检查 Key 保存后只发出原操作一次，取消后不发出操作。模型用独立事件表示 `src/App.tsx` 识别并消费待发操作的效果。每个场景只提交一个操作。AI 响应和浏览器存储由 Chrome 回归检查。

传入 `forget-action` 可验证旧路径。它使用 `3f68184^` 的做法，打开 Key 弹窗时丢弃原操作，验证成功后无请求。命令应退出 1。正常模式必须捕获该反例并通过当前实现。若临时把当前 reducer 的 `actionNeedsKey` 改成只打开 Key 弹窗，`current` 模式同样应退出 1。

```sh
npm run build
node e2e/audit-regressions.mjs comment_without_key reply_without_key retry_without_key
```

将 `REDLINE_HTML` 指向从 `3f68184^:Redline.html` 提取的旧文件。三条回归都应在验证 Key 后的续接请求次数断言处失败。正常版本还要通过取消后的持久批注与草稿检查。此模型已与 `8313fbd` 对照。修改 `dialogs` 或待发操作的效果后，核对模型和三条回归，再更新对照提交。
