# 部署与上线指南

## 本地验证

```bash
npm install
cp .env.example .env.local
npm run lint
npm run build
npm run start
```

生产服务默认监听 `3000`，访问 `http://localhost:3000`。

如需指定端口：

```bash
PORT=3001 npm run start
```

## 构建产物

`npm run build` 会执行两步：

1. `vite build` 生成前端静态资源到 `dist/`。
2. `esbuild server.ts ... --outfile=dist/server.cjs` 生成生产 Node 服务。

生产启动命令：

```bash
npm run start
```

## 环境变量

正式部署建议配置：

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `APP_URL`

按需配置：

- `GEMINI_API_KEY`

未配置 Supabase 时会使用 `data_db/` 本地文件。该模式只适合开发或单机临时运行，不适合云平台多实例和长期线上数据保存。

## Cloudflare Workers 部署

项目包含 `wrangler.jsonc` 和 `worker/cloudflare-worker.ts`：Vite 构建产物由 Workers Static Assets 托管，`/api/*` 请求由 Express Worker 处理。

先完成构建和配置检查：

```bash
npm run build
npx wrangler check
```

首次登录 Cloudflare：

```bash
npx wrangler login
```

在 Cloudflare Worker 中配置以下 Secrets：

```bash
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
```

不要配置或上传 `data_db/`。Workers 文件系统不是持久化存储，生产环境必须使用 Supabase。

部署命令：

```bash
npx wrangler deploy
```

## Supabase 初始化

完整步骤见 [SUPABASE.md](SUPABASE.md)。启动应用后可打开登录页上的数据库状态提示，或请求：

```bash
curl http://localhost:3000/api/db-status
```

接口会返回当前迁移 SQL。当前需要两张表：

- `users`
- `planners`

版本化迁移文件位于 `supabase/migrations/0001_initial_schema.sql`。

## 上线前检查

```bash
npm run lint
npm run build
npm run start
```

手动验收：

- 注册新账号。
- 登录后创建或修改一个年度/月度/周计划内容。
- 刷新页面后数据仍存在。
- 退出并重新登录后数据仍存在。
- 导出 JSON 可下载。
- 导入 JSON 可恢复数据。
- `/api/db-status` 显示预期数据库模式。

## 版本发布流程

1. 确认工作区干净，或明确本次发布包含哪些改动。
2. 更新 `CHANGELOG.md`。
3. 运行 `npm run lint && npm run build`。
4. 创建提交和标签，例如：

```bash
git add .
git commit -m "release: v0.1.1"
git tag v0.1.1
```

5. 部署到目标平台后执行上线后检查。
