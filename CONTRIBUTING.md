# Contributing to Redline

Thanks for your interest. Bug reports, small fixes, and documentation improvements are welcome.

## Before you start

- For bugs, open an issue with steps to reproduce.
- For larger changes or new features, open an issue first so we can agree on the approach.
- Never commit API keys, personal documents, or real résumé content. Use synthetic fixtures.

## Development

Use Node.js 22.13 or newer (24 recommended) and npm.

```sh
npm ci
npm run dev      # local dev server
npm test         # unit tests, no Chrome needed
npm run build    # type check and single-file build
```

The full release check, `npm run verify:release`, also runs the Chrome end-to-end suite and needs macOS, Google Chrome, and poppler. See the README for details.

## Pull requests

- Keep each pull request focused on one change.
- Add or update tests for behaviour you change.
- Make sure `npm test && npm run build` passes locally. GitHub Actions runs the checks on every pull request.
- Describe what changed and how you tested it.

## 中文

欢迎提交 Bug 反馈和小改动。较大的功能请先开 Issue 讨论。提交前请确保本地检查通过，并且不要提交 API Key 或真实个人资料。
