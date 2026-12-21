# Agent 指引

- Asyncannon 是独立的异步并发基准工具，使用 TypeScript、ES Modules、Node.js 26 和 pnpm 12。
- `lib/mod.ts` 是库入口，`src/cli.ts` 是 `cannon` 命令入口；保留 Deno 调用能力，不将 CLI 暴露为包的导入子路径。
- CLI 和 reporter 使用包名 `asyncannon` 导入库 API，CLI 可以用 `asyncannon/report/svg` 导入 SVG 报告 API；不要用相对路径跨模块边界导入库实现。
- 保留显式 `.ts` 源码导入后缀；构建时由 TypeScript 改写为 `.js`。CLI 子进程入口应和 CLI 一起发布。
- 测量、采样、结果存储和报告分别由各自模块负责。
- 验证命令：`pnpm test`、`pnpm check:type`、`pnpm check:fmt`、`pnpm check:publish`。
- 使用 Changesets 管理版本，发布 npm 成功后才为发布提交推送匹配的版本标签；发布流程见 [README.md](README.md)。
