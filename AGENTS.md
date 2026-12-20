# Agent 指引

- Asyncannon 是独立的异步并发基准工具，使用 TypeScript、ES Modules、Node.js 26 和 pnpm 12。
- `src/bench.ts` 是库入口，`src/bench-cli/main.ts` 是 `asyncannon` 命令入口；保留 Deno 调用能力。
- 保留显式 `.ts` 源码导入后缀；构建时由 TypeScript 改写为 `.js`。CLI 子进程入口应和 CLI 一起发布。
- 测量、采样、结果存储和报告分别由各自模块负责。不要在通用工具里引入 PostgreSQL 客户端依赖。
- 验证命令：`pnpm test`、`pnpm check:type`、`pnpm check:fmt`、`pnpm check:publish`。
- 只有版本标签匹配包版本时才发布 npm；发布流程见 [README.md](README.md)。
