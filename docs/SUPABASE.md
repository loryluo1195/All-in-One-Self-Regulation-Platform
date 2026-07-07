# Supabase 接入指南

本项目使用自己的 Express 登录系统，不使用 Supabase Auth。浏览器只请求本项目后端；后端再用 Supabase service role key 访问云数据库。

## 需要准备

在 Supabase 项目后台获取：

- Project URL -> `SUPABASE_URL`
- Project API anon public key -> `SUPABASE_ANON_KEY`
- Project API service_role secret key -> `SUPABASE_SERVICE_ROLE_KEY`

`SUPABASE_SERVICE_ROLE_KEY` 只能放在服务端环境变量里，不要写进前端代码，也不要提交到 Git。

## 本地配置

```bash
cp .env.example .env.local
```

填写：

```bash
SUPABASE_URL="https://xxxx.supabase.co"
SUPABASE_ANON_KEY="你的 anon key"
SUPABASE_SERVICE_ROLE_KEY="你的 service_role key"
```

## 初始化数据库

在 Supabase Dashboard -> SQL Editor 执行：

```sql
-- 文件位置：supabase/migrations/0001_initial_schema.sql
```

实际 SQL 以仓库中的 [supabase/migrations/0001_initial_schema.sql](../supabase/migrations/0001_initial_schema.sql) 为准。

该迁移会创建：

- `public.users`
- `public.planners`

并开启 RLS。因为后端使用 service role key，后端仍可读写；匿名客户端没有直接访问策略。

## 验证连接

启动应用：

```bash
npm run dev
```

如果 `3000` 被占用：

```bash
PORT=3001 npm run dev
```

查看状态：

```bash
curl http://localhost:3000/api/db-status
```

当返回中 `dbType` 为 `supabase` 时，云数据库已启用。若返回 `local-file`，看 `message` 和 `error`：

- `tables_missing`：没有执行迁移 SQL。
- `service_role_key_required`：缺少 `SUPABASE_SERVICE_ROLE_KEY`，或只配置了 anon key 且 RLS 阻止访问。
- 其他错误：检查 URL/key 是否来自同一个 Supabase 项目。

## 数据保存路径

- Supabase 正常：用户和计划保存到 `public.users` / `public.planners`。
- Supabase 未配置或不可用：自动回退到本地 `data_db/`，仅适合开发。

## 线上部署

部署平台必须配置：

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

不要依赖 `data_db/` 做线上持久化。
