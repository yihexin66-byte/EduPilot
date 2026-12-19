# EduPilot — AI-Powered Learning Companion

> 一个面向个人学习者的轻量级 **AI 智能教育 SaaS Web 平台**，完整打通「AI 生成结构化课程 → 沉浸式章节学习 → AI 助教上下文答疑 → AI 章节自测与错题本 → ECharts 学习数据分析与 AI 复盘」学习闭环。

---

## 核心功能一览

1. **用户认证与个人中心**：基于 Supabase Auth 实现邮箱注册、登录、会话持久化保持、路由登录拦截、自动创建 `profiles` 资料以及昵称/头像实时修改。
2. **AI 课程工坊（AI Course Workshop）**：输入主题、学科、学习水平（初学/进阶/深入）、学习目标与 4~6 章节数，经服务端 Edge Function 安全调用大模型生成结构化课程 JSON，支持预览微调、一键落库及完整课程 CRUD。
3. **沉浸式章节学习**：安全渲染 Markdown 讲义与代码块（`marked` + `DOMPurify` 过滤 XSS），自动追踪 `lesson_progress` 学习状态，全章完成后自动更新课程状态。
4. **AI 智能助教（AI Tutor）**：经典双栏会话界面，支持关联当前课程/章节上下文、最近 16 条多轮连续对话、内置「通俗解释 / 举例说明 / 深入讲解」快捷提问，对话持久化至 PostgreSQL 刷新不丢失。
5. **AI 智能测验与动态错题本**：基于当前章节讲义一键生成 5 道单选/判断题，支持在线答题、自动判分、逐题答案解析与历史成绩回溯；答错题目自动汇总至错题本，重测全对后动态消错。
6. **学习数据分析与 AI 总结**：基于 ECharts 绘制近 7/30 天学习趋势折线图与测验得分变化柱状图，真实统计课程完成率、错题分布、学习活动时间线与 `ai_usage_logs` Token 消耗，并支持一键生成 AI 阶段学习复盘。

---

## 系统架构

```mermaid
flowchart LR
  Browser["Vue 3 + TypeScript + Tailwind CSS"] -->|"Supabase Auth & RLS Queries"| DB[("Supabase PostgreSQL\n10 张业务表 + 全表 RLS")]
  Browser -->|"JWT + action 请求"| Edge["Supabase Edge Function\nai-service (Deno)"]
  Edge -->|"auth.getUser 校验 & 读取上下文"| DB
  Edge -->|"服务端 Secrets + 超时控制"| LLM["OpenAI 兼容大模型 API\nDeepSeek / Qwen / OpenAI"]
  Edge -->|"写入真实用量日志"| DB
```

---

## 技术栈

| 层级 | 技术选型 |
| --- | --- |
| 前端框架 | Vue 3 (Composition API) + TypeScript + Vite |
| 路由与状态 | Vue Router 4 + Pinia（仅管理共享的认证、Toast 与 UI 状态） |
| 样式与图标 | Tailwind CSS v4 + 自定义设计变量（深蓝/靛蓝/白 + 克制 Liquid Glass） + Lucide Icons |
| 数据可视化与安全渲染 | ECharts（按需引入）+ Marked + DOMPurify |
| 后端与数据库 | Supabase（Auth + PostgreSQL + RLS + Edge Functions） |
| AI 服务 | OpenAI 兼容接口（统一 `ai-service`，支持 `generate_course` / `chat` / `generate_quiz` / `learning_summary`） |

---

## 工程安全与稳定性亮点

- **数据库级多租户隔离（RLS）**：全部 10 张业务表均开启 PostgreSQL Row Level Security，不仅验证 `auth.uid() = user_id`，更对 `lessons`、`messages`、`quizzes` 等子表验证外键归属，绝不依赖前端隐藏按钮代替权限控制。
- **零密钥泄露**：前端仅配置 `VITE_SUPABASE_PUBLISHABLE_KEY`；`AI_API_KEY`、`AI_API_BASE_URL`、`AI_MODEL` 仅存于 Supabase Edge Functions Secrets，且 `.env.local` 已加入 `.gitignore`。
- **边界与异常防护**：
  - 服务端内置 `AbortController` 超时中断与第三方非 JSON 响应兜底；
  - 前后端双重 JSON 结构校验（课程 4~6 章、测验 5 题且答案必在选项中、去重选项）；
  - 路由与会话切换采用递增请求序号防止异步并发竞态；
  - 统一 `DOMPurify` 清洗 Markdown 防 XSS，登录回跳校验防开放重定向。

---

## 本地快速启动

### 1. 安装依赖

```powershell
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env.local`，填入你的 Supabase 项目地址与 Publishable Key：

```env
VITE_SUPABASE_URL=https://你的项目ID.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=你的Publishable密钥
```

### 3. 初始化数据库与 AI Edge Function

- 数据库 10 张表 + RLS 初始化：详见 [docs/database-setup.md](docs/database-setup.md)（可直接复制 [supabase/init_sql_editor.sql](supabase/init_sql_editor.sql) 到 Supabase SQL Editor 一键执行）。
- 部署 `ai-service` 与配置 AI Secrets：详见 [docs/ai-edge-function-setup.md](docs/ai-edge-function-setup.md)。

### 4. 启动、测试与构建

```powershell
# 启动本地开发服务器
npm run dev

# 运行边界条件自动化测试
npm test

# TypeScript 类型检查 + 生产环境打包
npm run build
```

---

## 项目文档索引

- [项目总览与架构设计（docs/project-overview.md）](docs/project-overview.md)
- [数据库初始化与 RLS 配置（docs/database-setup.md）](docs/database-setup.md)
- [AI Edge Function 部署与 Secrets 配置（docs/ai-edge-function-setup.md）](docs/ai-edge-function-setup.md)
- [本地开发规范与代码结构（docs/development-guide.md）](docs/development-guide.md)
- [生产环境部署指南（docs/deployment-guide.md）](docs/deployment-guide.md)
