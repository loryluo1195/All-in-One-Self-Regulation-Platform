# All-in-One Self-Regulation Platform

一体化日程自律管理平台，用于长期目标拆解、月度习惯打卡、周计划执行、番茄专注和数据复盘。项目面向备考、自学、个人成长和高强度任务管理场景，帮助用户把年度目标落到每天的行动和复盘数据里。

## 功能概览

- 年目标管理：按 12 个月拆解年度目标，支持月度里程碑视图。
- 月自律打卡：维护月度习惯清单，记录每日打卡和月度总结。
- 周时间子计划：按周一到周日安排时间段任务，支持自定义时间段、关联月习惯、复制本周计划到下一周。
- 番茄时间钟：从当天周计划中选择任务，完成番茄专注后生成专注记录。
- 数据分析：统计事件达成、计划工作量、事件完成率、番茄收成数、番茄专注时长和周报复盘。
- 账号与同步：支持注册、登录、修改密码、云端同步、导入导出备份。
- 管理员工具：支持本地命令行重置用户密码，便于开发和维护。

## 技术栈

- 前端：React 19、TypeScript、Vite、Tailwind CSS v4
- 后端：Express、Node.js、tsx
- 图表与 UI：Recharts、lucide-react、motion
- 数据存储：Supabase 优先，本地 JSON 文件作为开发 fallback
- 密码安全：PBKDF2/SHA512 + salt 哈希存储；新密码至少 8 位，包含大写字母、小写字母和数字。

## 快速启动

要求：Node.js 18 或以上。

```bash
npm install
cp .env.example .env.local
npm run dev
```

默认访问地址：

```text
http://localhost:3000
```

如果 `3000` 端口被占用：

```bash
PORT=3001 npm run dev
```

然后访问：

```text
http://localhost:3001
```

## 环境变量

复制 `.env.example` 到 `.env.local` 后按需填写：

```bash
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

说明：

- `SUPABASE_URL`：Supabase 项目地址。
- `SUPABASE_SERVICE_ROLE_KEY`：后端访问 Supabase 的 service role key，只能放在服务端环境变量中，不能暴露给前端。

未配置 Supabase 时，后端会自动回退到本地 `data_db/` JSON 文件，适合本地开发，不建议作为正式生产存储。

## Supabase 初始化

项目的 Supabase 表结构位于：

```text
supabase/migrations/0001_initial_schema.sql
```

需要创建的核心表：

- `public.users`：保存用户账号、salt 和 hash。
- `public.planners`：按 `user_id` 保存用户完整规划数据。

详细步骤见：

- [docs/SUPABASE.md](docs/SUPABASE.md)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

## 常用命令

```bash
npm run dev
npm run lint
npm run build
npm run start
npm run admin:reset-password -- <用户名> <新密码>
```

命令说明：

- `npm run dev`：启动本地开发服务，运行 Express + Vite。
- `npm run lint`：运行 TypeScript 类型检查。
- `npm run build`：构建前端和服务端生产产物，输出到 `dist/`。
- `npm run build:test`：构建测试前端到 `dist-test/`。本地开发和此测试构建保留番茄调试加速，正式构建不包含该功能。
- `npm run start`：运行生产构建产物。
- `npm run admin:reset-password -- <用户名> <新密码>`：本地管理员重置用户密码。

管理员重置密码工具会使用与登录接口一致的 PBKDF2/SHA512 哈希算法。配置了 Supabase 时会更新 Supabase 用户表；如果本地 `data_db/users.json` 中也存在该用户，会同步更新本地备份。

## 项目结构

```text
.
├── src/
│   ├── App.tsx                  # 应用主状态、认证、同步、页面切换
│   ├── types.ts                 # 持久化数据结构
│   ├── utils.ts                 # 日期、默认习惯、默认时间段等工具
│   └── components/
│       ├── AnnualPlan.tsx       # 年目标模块
│       ├── MonthlyPlan.tsx      # 月度习惯打卡模块
│       ├── WeeklyPlan.tsx       # 周计划模块
│       ├── PomodoroTimer.tsx    # 番茄钟模块
│       └── DataAnalysis.tsx     # 数据分析模块
├── server.ts                    # Express API、认证、数据库读写
├── scripts/
│   └── reset-password.ts        # 管理员重置密码工具
├── supabase/migrations/         # Supabase 初始化 SQL
├── docs/                        # 产品、开发、部署和测试文档
├── .env.example                 # 环境变量示例
└── package.json
```

## 数据与存储

顶层保存对象是 `AppPlannerData`，核心内容包括：

- `annualGoalsByYear`：按年份和月份保存年度目标。`annualGoals` 保留 2026 年的旧版月目标以兼容旧备份。
- `monthlyPlans`：月度计划和打卡。
- `weeklyPlans`：周计划和时间段。
- `pomodoros`：番茄专注记录。
- `currentYear`、`currentMonth`：保留给旧数据格式；现在登录或刷新时，月打卡按设备本地日期打开。周计划的日期字段为 `selectedWeekStartDate`。

数据保存流程：

```text
用户浏览器
  ↓
React 前端
  ↓
Express 后端 API
  ↓
Supabase / 本地 JSON fallback
```

前端不会直接持有 Supabase service role key。用户数据读写统一通过后端 API 完成。

## API 概览

- `GET /api/db-status`：查看当前数据库连接状态。
- `POST /api/auth/register`：注册账号并返回登录令牌，前端会自动进入已登录状态。
- `POST /api/auth/login`：登录账号。
- `POST /api/auth/change-password`：修改密码。
- `GET /api/auth/me`：校验当前登录态。
- `POST /api/auth/logout`：退出登录。
- `GET /api/planner`：读取当前用户规划数据。
- `POST /api/planner`：保存当前用户规划数据。

## 安全与 Git 忽略规则

不要提交以下内容：

- `.env*`
- `data_db/`
- `dist/`
- `node_modules/`
- 任何数据库密钥、用户数据、生成备份文件

项目已通过 `.gitignore` 排除这些本地文件。`.env.example` 可以提交，因为它只包含字段示例。

## 文档入口

- [AGENTS.md](AGENTS.md)：给 Codex/后续代理的最小项目记忆。
- [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md)：项目架构、数据模型、API 和当前风险。
- [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md)：开发流程和代码边界。
- [docs/ITERATION_RULES.md](docs/ITERATION_RULES.md)：迭代规范。
- [docs/USER_FLOWS.md](docs/USER_FLOWS.md)：核心用户流程。
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)：部署说明。
- [docs/SUPABASE.md](docs/SUPABASE.md)：Supabase 配置说明。
- [docs/TEST_CHECKLIST.md](docs/TEST_CHECKLIST.md)：测试检查清单。
- [CHANGELOG.md](CHANGELOG.md)：版本更新记录。

## 开发约定

- 涉及持久化数据结构时，优先检查并更新 `src/types.ts`。
- 顶层业务状态集中在 `src/App.tsx`。
- 组件内部只保留临时 UI 状态。
- 用户功能完成后运行：

```bash
npm run lint
npm run build
```

- 完成功能或产品变更后更新 `CHANGELOG.md`。

## 部署建议

开发阶段可以在本地运行。准备给他人试用时，可部署到支持 Node.js 后端的云平台，并配置 Supabase 环境变量。

如果主要面向中国大陆用户长期使用，建议评估国内云服务器和国内 PostgreSQL 数据库，以获得更稳定的访问体验。
