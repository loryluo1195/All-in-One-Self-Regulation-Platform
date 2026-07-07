# 开发指南

本指南用于后续迭代时快速判断“改哪里、怎么验证、怎么记录”。完整项目事实见 [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md)。

## 开发前阅读顺序

1. `AGENTS.md`
2. `docs/PROJECT_CONTEXT.md`
3. 与任务直接相关的源码文件

除非任务跨模块，不需要每次读完整 `src/components/`。

## 改动决策

### 数据先行

只要功能会被保存、导入导出、跨设备同步或进入统计分析，先检查 `src/types.ts` 的数据结构。

常见持久化类型：

- `AnnualGoals`
- `MonthPlan`
- `WeeklySchedule`
- `PomodoroSession`
- `AppPlannerData`

### 状态边界

- `src/App.tsx`：认证、主 planner 数据、保存/加载、页面切换、全局 toast、导入导出。
- 组件内部：编辑框、弹窗开关、拖拽状态、计时器运行态等临时 UI 状态。
- `src/utils.ts`：可复用纯函数、默认配置、日期/节假日逻辑。

### 存储兼容

持久化数据变更时，需要考虑三处旧数据：

- 浏览器 localStorage 的 `integration_planner_app_data_v1`
- 后端 Supabase `planners.data`
- 本地文件 fallback 的 `data_db/planner_<userId>.json`

优先做向后兼容读取，而不是要求用户清空数据。

## 开发流程

1. 定位数据结构和现有调用链。
2. 小范围修改组件或服务端逻辑。
3. 如有数据契约变化，同步更新 `docs/PROJECT_CONTEXT.md`。
4. 运行检查：

```bash
npm run lint
npm run build
```

5. 用户功能完成后更新 `CHANGELOG.md`。

## 模块迭代方向

- 年度规划：目标拆解、里程碑、完成率、目标版本历史。
- 月度计划：连续打卡、习惯分组、月度趋势、提醒设置。
- 周计划：拖拽体验、任务优先级、模板复用、跨周复制。
- 番茄钟：任务绑定、休息周期、专注统计、声音设置持久化。
- 数据分析：周报/月报、趋势图、习惯复盘、可导出报告。
- 账号与存储：正式迁移 SQL、密码策略、持久 session、线上备份。

## 版本管理

当前目录尚未初始化 Git 仓库。开始正式迭代前建议：

```bash
git init
git add .
git commit -m "chore: baseline imported app"
```

推荐分支：

- `main`：稳定可发布版本。
- `feature/<name>`：单功能开发。
- `fix/<name>`：缺陷修复。

提交信息建议：

- `feat: add monthly habit streaks`
- `fix: preserve weekly slot status on edit`
- `docs: update deployment runbook`
- `chore: configure project metadata`
