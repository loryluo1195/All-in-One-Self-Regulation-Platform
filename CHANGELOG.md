# 更新日志

## [0.1.2] - 2026-07-07

### 新增
- 新增 Supabase 迁移文件 `supabase/migrations/0001_initial_schema.sql`。
- 新增 `docs/SUPABASE.md`，整理云数据库配置、初始化和验证流程。

### 变更
- 后端 Supabase 连接优先使用 `SUPABASE_SERVICE_ROLE_KEY`，并返回更明确的 `/api/db-status` 状态。
- 服务端端口支持通过 `PORT` 环境变量覆盖，便于避开本地端口占用。

## [0.1.1] - 2026-07-07

### 文档
- 新增 `AGENTS.md`，作为后续 Codex 迭代的最小上下文入口。
- 新增 `docs/PROJECT_CONTEXT.md`，整理架构、数据模型、API、存储流和技术债。
- 重写 README、开发指南和部署指南，降低后续开发上下文成本。

## [0.1.0] - 2026-07-07

### 新增
- 搭建基础 React + TypeScript 项目结构
- 实现年度目标、月度习惯、周计划、番茄钟、数据分析模块
- 增加用户登录与数据持久化能力
- 增加本地开发与构建说明文档
