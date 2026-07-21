# 一体化日程自律管理

面向个人成长、自律备考和日程复盘的 Web 应用。当前是可运行 MVP，已包含年度目标、月度习惯、周计划、番茄钟、数据分析、登录和数据持久化。

## 快速启动

要求：Node.js 18+

```bash
npm install
cp .env.example .env.local
npm run dev
```

默认访问：`http://localhost:3000`

如果 `3000` 端口已被其他项目占用：

```bash
PORT=3001 npm run dev
```

然后访问 `http://localhost:3001`。

## 常用命令

```bash
npm run dev      # 本地开发，启动 Express + Vite
npm run lint     # TypeScript 检查
npm run build    # 生产构建，输出 dist/
npm run start    # 运行生产构建产物
npm run admin:reset-password -- <用户名> <新密码>  # 本地管理员重置用户密码
```

管理员重置密码工具会使用与登录接口相同的 PBKDF2/SHA512 哈希算法。配置了 Supabase 时会更新 Supabase 用户表；如果本地 `data_db/users.json` 中也存在该用户，会同步更新本地备份。

## 文档入口

- [AGENTS.md](AGENTS.md)：给 Codex/后续代理的最小项目记忆，未来迭代优先读它。
- [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md)：架构、数据模型、API、存储流和当前技术债。
- [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md)：开发流程、代码边界和迭代规范。
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)：上线前检查、环境变量和部署流程。
- [docs/SUPABASE.md](docs/SUPABASE.md)：Supabase 云数据库接入和验证。
- [CHANGELOG.md](CHANGELOG.md)：版本记录。

## 核心结构

- `src/App.tsx`：主状态、登录、同步、页面切换、导入导出。
- `src/types.ts`：持久化数据结构。
- `src/utils.ts`：日期、默认习惯、默认时间段、节假日。
- `src/components/`：各功能模块 UI。
- `server.ts`：Express API、认证、Supabase/本地文件存储、生产静态服务。

## 环境变量

复制 `.env.example` 到 `.env.local` 后按需填写：

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`
- `APP_URL`

Supabase 初始化见 [docs/SUPABASE.md](docs/SUPABASE.md)。未配置 Supabase 时，后端会回退到本地 `data_db/` JSON 文件，适合本地开发，不适合作为正式线上持久化方案。

## 后续协作原则

1. 涉及保存数据的功能，先检查并更新 `src/types.ts`。
2. 顶层业务状态优先放在 `src/App.tsx`，组件内只放临时 UI 状态。
3. 改完用户功能后运行 `npm run lint` 和 `npm run build`。
4. 上线或完成明确功能后更新 `CHANGELOG.md`。
