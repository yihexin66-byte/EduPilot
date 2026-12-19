# EduPilot 项目深度解析与面试指南

> **文档目的**：帮助你从架构、技术栈、核心业务逻辑、端到端数据流到工程难点彻底吃透 **EduPilot**，并准备了一套可直接用于面试的讲解话术与高频追问参考答案。

---

## 一、面试开场：怎么向面试官讲好这个项目？

### 1.1 30 秒极速版（自我介绍 / 项目概览）

> 「**EduPilot** 是我独立设计与实现的一个面向个人学习者的轻量级 **AI SaaS 学习平台**。它针对自学过程中“缺路径、没人问、难检验、没反馈”四个痛点，打通了 **AI 生成结构化课程 → Markdown 讲义学习 → 带上下文的 AI 助教答疑 → 章节自测与错题本 → ECharts 数据分析与 AI 总结** 的完整闭环。技术上前端采用 **Vue 3 + TypeScript + Pinia + Tailwind CSS 4 + ECharts 6**，后端采用 **Supabase（PostgreSQL 10 张表 + Auth + 全表 RLS 行级安全）+ Deno Edge Function** 统一代理大模型调用，实现了密钥零暴露、多用户严格数据隔离和稳定的 AI 结构化输出。」

### 1.2 2 分钟完整讲述框架（推荐面试节奏）

1. **业务闭环（20 秒）**：用一句话串起 5 个核心场景（生课 → 学课 → 问助教 → 做测验 → 看分析），说明不是套壳聊天框，而是有真实数据模型支撑的学习系统。
2. **架构选型（30 秒）**：说明采用 **SPA + Supabase BaaS + 单一 Edge Function 网关**，省去 CRUD 样板代码，把精力集中在 **10 张表的关系建模、全表 RLS 数据隔离、AI 统一鉴权与结构化校验**。
3. **工程亮点（50 秒）**：挑 3 个最能体现工程能力的点展开：
   - **安全纵深防御**：JWT 鉴权 + 服务端 Secrets 托管 AI Key + 全表 RLS（含跨表 `EXISTS` 外键归属校验）+ `DOMPurify` 防 Markdown XSS + 路由安全回跳防开放重定向；
   - **AI 稳定性保障**：服务端 `AbortController` 超时中断 + 兼容代码块包裹的 JSON 提取 + 前后端双重 Schema 校验 + 历史消息截断防 Token 溢出 + `ai_usage_logs` 调用审计；
   - **前端体验与性能**：ECharts 按需引入 + `ResizeObserver` 自适应销毁防内存泄漏、多表 `Promise.all` 并发聚合、多表写入失败补偿回滚、Apple Liquid Glass 视觉体系与 Chromium 边缘玻璃折射。
4. **总结收尾（20 秒）**：补充已编写边界单元测试与清晰的项目演进方向（SSE 流式、RPC 事务、限流配额），自然引导面试官向你熟悉的领域追问。

---

## 二、项目整体架构

### 2.1 系统总体架构图

```mermaid
flowchart TB
  subgraph Client["前端 SPA（Vue 3.5 + TypeScript + Vite 8）"]
    Router["Vue Router 5\n全局前置鉴权守卫"]
    Pages["Pages 视图层\nDashboard / Courses / Lesson / Assistant / Quizzes / Analytics / Settings"]
    Comp["Components 组件层\nMarkdownRenderer / BaseChart / StatCard / DefaultAvatar / State*"]
    Store["Pinia 状态层\nauth / ui / toast"]
    Service["Services 数据层\nauth / courses / lessons / assistant / quizzes / analytics / ai"]
    Utils["Utils & Composables\nvalidators / format / useLiquidGlass"]
  end

  subgraph Supabase["Supabase 平台（BaaS + Serverless）"]
    Auth["Supabase Auth\nJWT 会话管理"]
    PostgREST["PostgREST API\n自动 REST 接口"]
    PG[("PostgreSQL\n10 张业务表 + 索引 + 触发器 + 全表 RLS")]
    Edge["Edge Function: ai-service（Deno）\nJWT 校验 / Action 分发 / 超时控制 / JSON 校验 / 审计日志"]
  end

  LLM["上游 OpenAI 兼容大模型 API\n（Secrets 托管 BaseURL / Key / Model）"]

  Router --> Pages
  Pages --> Comp
  Pages --> Store
  Pages --> Service
  Service --> Utils
  Store --> Auth
  Service -->|"携带 JWT 访问业务数据"| PostgREST
  PostgREST -->|"auth.uid() 强制行级隔离"| PG
  Service -->|"functions.invoke('ai-service')"| Edge
  Edge -->|"校验 JWT + 按 RLS 读取上下文/写审计"| PG
  Edge -->|"Bearer AI_API_KEY + AbortController"| LLM
```

### 2.2 前端目录与分层职责

| 目录 | 核心文件 | 职责边界 |
| --- | --- | --- |
| `src/router/` | `index.ts` | 路由总表（公开路由 `/login` `/register` + 内部应用 `/app/*`），全局 `beforeEach` 恢复登录态并拦截未登录访问 |
| `src/layouts/` | `AppLayout.vue`, `AuthLayout.vue` | 区分登录后工作台（悬浮侧边栏 + 顶栏全局搜索 `⌘K` + AI 用量胶囊 + 头像菜单）与认证页布局 |
| `src/pages/` | 7 大模块 11 个页面 | 页面级编排、加载/空/错三态展示、用户交互事件处理，不直接拼写底层 SQL 或 fetch |
| `src/services/` | `ai.ts`, `auth.ts`, `courses.ts`, `lessons.ts`, `assistant.ts`, `quizzes.ts`, `analytics.ts` | 封装全部 Supabase 查询、聚合计算、多表写入与回滚补偿、Edge Function 调用与错误语义化 |
| `src/stores/` | `auth.ts`, `ui.ts`, `toast.ts` | 仅存放跨页面共享状态（登录会话与资料、侧边栏/搜索弹窗开关、全局提示队列），业务列表数据留在页面内按需拉取 |
| `src/components/` | `MarkdownRenderer.vue`, `BaseChart.vue`, `DefaultAvatar.vue`, `StatCard.vue`, `State*.vue` | 可复用 UI 与安全/图表封装，隔离第三方库依赖 |
| `src/composables/` | `useLiquidGlass.ts` | 封装 Chromium SVG `feDisplacementMap` 玻璃边缘折射逻辑与 `ResizeObserver` 生命周期 |
| `src/utils/` | `validators.ts`, `format.ts` | 纯函数：AI JSON 客户端二次校验、URL 协议安全校验、防开放重定向、边界安全的时长与日期格式化 |
| `supabase/` | `migrations/20261218000001_init_schema.sql`, `functions/ai-service/index.ts` | 数据库幂等初始化脚本（10 张表 + 13 个索引 + 4 个触发器 + 全表 RLS + 最小 GRANT）与统一 AI 服务端入口 |
| `tests/` | `boundary.test.ts` | 使用 Node 原生 `node:test` 覆盖格式化边界、安全跳转、URL 协议拦截与 AI 数据结构校验（10 项用例） |

---

## 三、技术栈与选型理由

### 3.1 技术栈清单

| 层级 | 技术 | 版本（`package.json`） | 核心用途 |
| --- | --- | --- | --- |
| 前端框架 | **Vue 3** (`<script setup>`) | `^3.5.47` | Composition API 逻辑复用、响应式 UI、`useId()` 等新特性 |
| 开发语言 | **TypeScript** | `~6.0.3` | 全链路强类型约束（数据库模型、AI 草稿结构、服务返回值） |
| 构建工具 | **Vite** | `^8.4.3` | 极速冷启动、路由懒加载代码分割、静态资源哈希打包 |
| 路由与状态 | **Vue Router 5 + Pinia 3** | `^5.7.5` / `^3.x` | 声明式嵌套路由守卫 + 轻量模块化全局状态 |
| 样式体系 | **Tailwind CSS 4** + CSS Tokens | `^4.3.5` | 原子化开发 + `tokens.css` 统一 Liquid Glass 视觉变量 |
| 图表可视化 | **ECharts 6**（按需引入） | `^6.1.0` | 仅注册 `LineChart`、`BarChart`、`Grid`、`Tooltip`、`CanvasRenderer` |
| 安全渲染 | **marked + DOMPurify** | `^18.4.2` / `^3.5.1` | Markdown 解析 + 严格 HTML 清洗防 XSS |
| 图标库 | **lucide-vue-next** + 定制 SVG | `^1.0.0` | 线性图标 + 定制渐变火焰/学士帽/默认头像 SVG |
| 后端与数据库 | **Supabase (PostgreSQL + Auth + RLS)** | `@supabase/supabase-js ^2.120.1` | 鉴权、关系型持久化、行级安全隔离、实时表级授权 |
| AI 网关 | **Supabase Edge Functions (Deno)** | `ai-service` | 统一代理 OpenAI 兼容大模型，保护 API Key 并记录 Token 审计 |
| 测试 | **Node 原生 `node:test`** | Node Built-in | 零额外测试框架依赖，快速校验核心工具与边界逻辑 |

### 3.2 面试官常问的选型权衡

1. **为什么选 Supabase 而不是自建 Node.js / Express + MySQL？**
   - 个人轻量 SaaS 项目如果自建后端，大量时间会耗在注册登录、JWT 刷新、ORM 样板、接口鉴权和服务器运维上。
   - Supabase 直接提供了 PostgreSQL 完整关系型能力（外键、唯一约束、触发器、JSONB、索引）+ 内置 Auth + **数据库级 RLS 策略** + Deno Edge Functions，让我能用极低的运维成本实现**企业级多租户数据隔离**，把精力聚焦在业务闭环和 AI 稳定性上。
2. **为什么所有 AI 能力合并在一个 `ai-service` Edge Function 中，而不是拆 4 个函数？**
   - `generate_course`、`chat`、`generate_quiz`、`learning_summary` 共享完全相同的前置基础设施：**CORS、JWT 身份校验、Secrets 读取、`AbortController` 超时控制、上游错误分类映射、`ai_usage_logs` 审计入库**。
   - 通过 `action` 参数统一分发，避免 4 份重复代码和冷启动分散，同时内部用独立 handler 函数（`handleGenerateCourse` 等）保持清晰解耦；如果未来某个能力需要独立扩缩容或流式长连接，可以零成本拆分成独立函数。
3. **为什么前端不直接请求大模型 API？**
   - 直接请求必然把 `AI_API_KEY` 打包进前端代码，任何人打开 DevTools 就能盗刷额度；
   - 放在 Edge Function 中，密钥保存在 Supabase Secrets，客户端必须携带有效登录 JWT 才能调用，且服务端可直接按 RLS 读取课程讲义上下文并强制写入 `ai_usage_logs` 审计日志。

---

## 四、核心功能逻辑拆解

### 4.1 认证与会话恢复（`src/stores/auth.ts` + `src/router/index.ts`）

- **刷新不掉登录态**：路由守卫 `router.beforeEach` 每次跳转前先 `await authStore.initializeAuth()`。
- **防并发初始化**：`auth.ts` 内用 `initPromise` 缓存初始化 Promise，避免首屏多个钩子并发重复拉取 Session。
- **规避 Supabase 回调死锁**：`supabase.auth.onAuthStateChange` 回调里通过 `window.setTimeout(() => void loadProfile(...), 0)` 延后到下一个宏任务加载 `profiles`，避免在认证内部锁未释放时同步发请求导致阻塞。
- **数据库自动建档**：PostgreSQL 触发器 `on_auth_user_created`（`SECURITY DEFINER`）在 `auth.users` 插入后自动往 `public.profiles` 写入默认昵称（优先取注册 metadata，其次取邮箱前缀），前端 `fetchOrEnsureProfile` 再兜底确保资料存在。
- **防开放重定向**：登录后回跳 `redirect` 参数必须经过 `sanitizeSafeRedirect()` 校验，仅允许站内 `/` 开头路径，拦截 `//evil.com`、`https://...`、`javascript:` 等危险跳转。

### 4.2 AI 课程工坊（`CourseCreatePage.vue` → `ai.ts` → `courses.ts`）

1. 用户填写主题（2~100 字）、学科、难度（`beginner/intermediate/advanced`）、目标（4~600 字）和章节数（4~6 章）。
2. 调用 `ai-service`（`action: 'generate_course'`，超时 55s，`response_format: { type: 'json_object' }`）。
3. **双端结构校验**：
   - 服务端 `parseJsonFromModelOutput` 兼容模型偶尔带 ```` ```json ```` 包裹的情况，`validateGeneratedCourse` 严格校验字段完整、章节数 4~6、正文 ≥ 40 字、预计时长夹紧在 5~180 分钟（异常兜底 20 分钟）。
   - 前端 `validateCourseDraftOnClient` 二次校验，防止异常响应污染 UI。
4. 用户在界面预览并可手动微调标题/简介/章节后点击保存：
   - 先插入 `courses` 表拿到 `course.id`，再批量插入 `lessons`（带 `sort_order: 1..N`）。
   - **失败补偿回滚**：若 `lessons` 批量写入失败，立即执行 `delete` 清理刚创建的 `courses` 主记录，杜绝孤立空课程。

### 4.3 沉浸式章节学习（`LessonLearnPage.vue` → `lessons.ts`）

- **安全 Markdown 渲染**：`MarkdownRenderer.vue` 使用 `marked`（开启 `gfm`、`breaks`）解析后，再经 `DOMPurify.sanitize` 清洗并显式 `FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form']`，纵深防御 AI 输出内容中的 XSS 风险。
- **原子化进度更新**：`lesson_progress` 表有唯一约束 `UNIQUE (user_id, lesson_id)`，前端直接用 `upsert` 原子切换 `not_started` / `in_progress` / `completed`，重复点击幂等且触发器自动刷新 `updated_at`。
- **一键联动助教与测验**：在章节页可直接跳转 `/app/assistant?courseId=...&lessonId=...` 带着当前讲义提问，或直接触发 `generate_quiz` 生成本章节 5 题自测。

### 4.4 AI 智能助教（`AssistantPage.vue` → `assistant.ts` → `ai-service`）

- **会话与消息双表持久化**：`conversations` 存会话与可选 `course_id`（外键 `ON DELETE SET NULL`，删课不误删历史问答），`messages` 存逐条 `user / assistant` 消息（外键 `ON DELETE CASCADE`，删会话自动清空消息）。
- **上下文精准注入**：服务端 `buildTutorContextText` 使用带用户 JWT 的 `userClient` 按 RLS 安全查询关联课程目录与当前章节讲义（截断至前 3200 字），拼入 System Prompt，既让回答紧扣讲义，又避免越权读取他人课程。
- **上下文窗口控制**：历史消息只保留最近 **16 条**，单条上限 **2500 字**，防止多轮对话撑爆 Token 窗口或费用失控。

### 4.5 智能测验与动态错题本（`QuizzesPage.vue` / `QuizDetailPage.vue` → `quizzes.ts`）

- **结构化出题与容错归一化**：`generate_quiz` 固定生成 **5 题（3 单选 + 2 判断）**。服务端校验器做了实用兜底：
  - 选项自动 `Set` 去重并过滤空串；
  - 判断题自动把 `true/false/对/错` 统一归一化为 `["正确", "错误"]`；
  - 单选题若模型在 `correct_answer` 里返回了 `A/B/C/D` 字母而不是选项全文，自动映射回对应索引的选项文本；若仍无法匹配则报错拒绝，绝不入库脏题目。
- **自动计分与动态错题本**：用户提交作答后写入 `quiz_attempts`（`answers` 以 JSONB 存 `{ [questionId]: userAnswer }`，`score` 范围 0~100）。错题本**不单独冗余建表**，而是按每个测验**最新一次作答**动态比对 `correct_answer` 聚合——用户重新练习并答对后，错题自动移出错题本，数据天然一致。

### 4.6 学习总览与数据分析（`DashboardPage.vue` / `AnalyticsPage.vue` → `analytics.ts`）

- **本地时区日期桶聚合**：`toLocalDateKey()` 使用本地年月日拼接 `YYYY-MM-DD`，避免 `toISOString()` 转 UTC 导致北京时间 00:00~08:00 的学习记录漂移到前一天。
- **并行拉取与内存聚合**：使用 `Promise.all` 并发拉取课程、章节、进度、测验、作答和 AI 日志，通过 `Map` / `Set` 做 $O(N)$ 聚合，彻底消除循环请求带来的 N+1 问题。
- **ECharts 工程化封装**：`BaseChart.vue` 按需注册图表组件（减小打包体积），结合 `ResizeObserver` 自动响应式 `resize()`，在 `onBeforeUnmount` 中断开观察并 `dispose()` 实例，杜绝内存泄漏。
- **AI 阶段性学习总结**：服务端直接基于该用户真实数据库统计数据（完成率、总时长、均分、最多 6 道待复盘错题）生成 300~500 字 Markdown 建议，要求模型严禁编造数据。

---

## 五、数据库模型与核心数据流程

### 5.1 PostgreSQL 10 张表速览

| 表名 | 核心字段 | 关键约束 / 设计要点 |
| --- | --- | --- |
| `profiles` | `id (FK auth.users)`, `display_name`, `avatar_url` | 注册触发器自动建档 |
| `courses` | `id`, `user_id`, `title`, `subject`, `level`, `status` | `CHECK` 枚举约束 + `(user_id, updated_at DESC)` 索引 |
| `lessons` | `id`, `user_id`, `course_id`, `title`, `content_md`, `sort_order`, `estimated_minutes` | `UNIQUE(course_id, sort_order)` 保证顺序唯一；级联删 |
| `lesson_progress` | `id`, `user_id`, `lesson_id`, `status`, `completed_at` | `UNIQUE(user_id, lesson_id)` 支持 `upsert` 幂等更新 |
| `conversations` | `id`, `user_id`, `course_id (nullable)`, `title` | `course_id ON DELETE SET NULL` 删课保留对话 |
| `messages` | `id`, `conversation_id`, `user_id`, `role`, `content` | `(conversation_id, created_at ASC)` 顺序读取索引 |
| `quizzes` | `id`, `user_id`, `course_id`, `lesson_id`, `title` | 关联课程与来源章节，级联删 |
| `quiz_questions` | `id`, `quiz_id`, `question_type`, `options (JSONB)`, `correct_answer`, `explanation` | 无 `user_id`，RLS 通过 `EXISTS(quizzes)` 继承归属权限 |
| `quiz_attempts` | `id`, `user_id`, `quiz_id`, `answers (JSONB)`, `score (0~100)` | 记录每次自测历史，支撑成绩成长曲线与动态错题本 |
| `ai_usage_logs` | `id`, `user_id`, `action`, `model`, `total_tokens` | 记录全部 4 类 AI 调用与 Token 消耗，支撑顶栏计数与分析页审计 |

### 5.2 核心数据流时序图

#### 流程 1：AI 生成课程并安全落库（含失败回滚补偿）

```mermaid
sequenceDiagram
  actor User as 用户
  participant UI as CourseCreatePage
  participant AISvc as services/ai.ts
  participant Edge as Edge Function (ai-service)
  participant LLM as 上游大模型 API
  participant DB as PostgreSQL (RLS)

  User->>UI: 填写主题/学科/难度/目标/章节数
  UI->>AISvc: generateCourseWithAI(payload)
  AISvc->>Edge: invoke('ai-service', { action: 'generate_course', ... }) + JWT
  Edge->>DB: auth.getUser(jwt) 校验登录态
  Edge->>LLM: POST /chat/completions (json_object, timeout 55s)
  LLM-->>Edge: 返回课程 JSON + usage.total_tokens
  Edge->>Edge: parseJsonFromModelOutput + validateGeneratedCourse
  Edge->>DB: INSERT ai_usage_logs（写审计失败不阻断主流程）
  Edge-->>AISvc: 返回校验通过的课程草稿
  AISvc->>AISvc: validateCourseDraftOnClient 二次校验
  AISvc-->>UI: 展示预览，允许用户微调
  User->>UI: 点击「保存课程」
  UI->>DB: INSERT courses -> 拿到 course.id
  UI->>DB: 批量 INSERT lessons (sort_order 1..N)
  alt lessons 写入失败
    UI->>DB: 补偿 DELETE courses WHERE id = course.id
    UI-->>User: 提示具体错误，不留孤立空课程
  else 写入成功
    UI-->>User: 跳转到 /app/courses/:id
  end
```

#### 流程 2：带课程/章节上下文的 AI 助教多轮对话

```mermaid
sequenceDiagram
  actor User as 用户
  participant UI as AssistantPage
  participant DB as PostgreSQL (RLS)
  participant Edge as Edge Function (ai-service)
  participant LLM as 上游大模型 API

  User->>UI: 输入问题（当前会话已关联 courseId / lessonId）
  UI->>DB: INSERT messages (role='user') 持久化用户消息
  UI->>Edge: invoke('ai-service', { action: 'chat', message, history, courseId, lessonId })
  Edge->>DB: auth.getUser(jwt) + 按 RLS 查询 lessons/courses 上下文
  Edge->>Edge: 拼装教学 System Prompt + 截断最近 16 条历史（单条≤2500字）
  Edge->>LLM: POST /chat/completions (timeout 40s)
  LLM-->>Edge: 返回 Markdown 教学回复 + total_tokens
  Edge->>DB: INSERT ai_usage_logs
  Edge-->>UI: 返回 reply
  UI->>DB: INSERT messages (role='assistant') 持久化助教回复
  UI->>UI: MarkdownRenderer (marked + DOMPurify) 安全渲染
```

#### 流程 3：章节自测出题、作答与学习分析闭环

```mermaid
sequenceDiagram
  actor User as 用户
  participant Lesson as LessonLearnPage / QuizDetailPage
  participant Edge as Edge Function (ai-service)
  participant DB as PostgreSQL (RLS)
  participant Analytics as AnalyticsPage / DashboardPage

  User->>Lesson: 在章节页点击「一键生成测验」
  Lesson->>Edge: invoke('ai-service', { action: 'generate_quiz', lessonId })
  Edge->>DB: 按 RLS 读取 lesson 讲义（≤4000字）与所属 course
  Edge->>Edge: 调用大模型生成 5 题 + 选项去重/答案归一化校验
  Edge-->>Lesson: 返回 5 题草稿
  Lesson->>DB: INSERT quizzes + 批量 INSERT quiz_questions（失败则回滚 quizzes）
  User->>Lesson: 完成 5 题并提交
  Lesson->>DB: INSERT quiz_attempts (answers JSONB, score)
  User->>Analytics: 打开首页或学习分析页
  Analytics->>DB: Promise.all 并发读取 6~7 张表
  Analytics->>Analytics: 本地时区日期桶聚合 + 错题动态比对 + ECharts 渲染
```

---

## 六、高频面试问题与参考回答

### A. 架构与全栈设计

#### Q1：为什么用 Supabase 而不是自己写一套 Node.js / Spring Boot 后端？直接前端连数据库安全吗？
> **参考回答**：
> 1. **选型权衡**：EduPilot 定位是轻量级个人 AI SaaS，90% 的业务是标准关系型 CRUD + 用户隔离 + 少数 AI 计算任务。用 Supabase 可以直接复用成熟的 Auth JWT、PostgREST 和 PostgreSQL 触发器，把开发重心放在数据建模、权限策略和 AI 工程稳定性上。
> 2. **为什么前端调 PostgREST 是安全的**：安全性绝对不是靠前端隐藏按钮，而是靠**数据库层的全表 RLS（Row Level Security）+ 最小表级 GRANT**：
>    - 未登录的 `anon` 角色对业务表没有任何 `GRANT` 权限；
>    - 已登录的 `authenticated` 角色访问每一行数据时，PostgreSQL 都会强制检查 `auth.uid() = user_id`；
>    - 涉及外键关联写入时（例如往 `lessons`、`messages`、`quizzes` 插入数据），RLS 的 `WITH CHECK` 还嵌套了 `EXISTS` 子查询校验父记录（如 `courses`、`conversations`）也必须属于当前 `auth.uid()`，从数据库内核层彻底封死水平越权和伪造外键攻击。
>    - 所有敏感密钥（`AI_API_KEY`）只在 Deno Edge Function 的 Secrets 中存在，前端完全不可见。

#### Q2：前端直接调 Supabase 写多张表（如 `courses` + `lessons`、`quizzes` + `quiz_questions`），没有传统后端事务，写一半失败怎么办？
> **参考回答**：
> 1. **当前方案（补偿回滚）**：我在 `services/courses.ts` 和 `services/quizzes.ts` 中实现了显式的**应用层补偿机制**——先写入主表拿到 ID，再批量写入子表；一旦子表写入报错，立即执行 `DELETE` 清理已创建的主表记录，避免留下没有章节的空课程或没有题目的空测验。
> 2. **进一步演进方案**：我清楚应用层补偿在极端断网或页面强关时仍存在极小概率残留风险；如果未来需要强一致性 ACID 事务，可以直接在 PostgreSQL 里编写 `CREATE FUNCTION` RPC（如 `create_course_with_lessons(jsonb)`），把主子表插入包裹在同一个数据库事务中原子提交。

#### Q3：为什么只建一个 `ai-service` Edge Function？后期业务变复杂怎么办？
> **参考回答**：
> 当前 4 个 AI 动作（生课、对话、出题、总结）共享同一套横切关注点：CORS、JWT 校验、Secrets 读取、超时中断、错误分类和 `ai_usage_logs` 写入。合并为一个入口函数通过 `action` 分发，能极大减少重复代码和冷启动开销；同时函数内部每个任务都有独立的 handler 和 validator。如果后续 `chat` 需要改造成 **SSE 流式响应** 或不同任务有不同的限流策略，只需把公共鉴权/日志模块抽成 `_shared/`，再把 `chat` 拆成独立 Edge Function 即可平滑演进。

---

### B. AI 工程与稳定性

#### Q4：大模型经常不按要求的 JSON 格式返回（比如包了 Markdown 代码块、字段缺失、答案写了 `"A"` 而不是选项全文），你是怎么处理的？
> **参考回答**：
> 我在 EduPilot 里做了**四层防御**：
> 1. **Prompt + API 约束**：Prompt 中给出精确 JSON Schema 与字段规则，并在 `generate_course` / `generate_quiz` 中显式开启 `response_format: { type: 'json_object' }`。
> 2. **容错提取**：`parseJsonFromModelOutput()` 优先直接 `JSON.parse`，失败时自动正则剥离 ```` ```json ... ``` ```` 代码块，再回退到截取首尾 `{ ... }`。
> 3. **语义归一化与强校验**：比如出题校验 `validateGeneratedQuiz()` 会对选项用 `Set` 去重，把判断题的 `true/false/对/错` 归一化为 `"正确"/"错误"`，把单选题的 `"A"~"D"` 自动映射回选项文本；课程校验会对异常 `estimated_minutes` 做 5~180 分钟边界检查并安全兜底 20 分钟。
> 4. **前后端双重校验 + 绝不伪造成功**：服务端校验不通过直接抛可读中文错误让用户重试；客户端收到响应后再跑一遍 `validators.ts`，并给这些校验逻辑写了单元测试覆盖。

#### Q5：AI 助教多轮对话越聊越长，或者章节讲义很长，怎么防止 Token 超限和成本失控？
> **参考回答**：
> 在 `ai-service` 的 `handleTutorChat` 和 `buildTutorContextText` 中做了三处硬性截断保护：
> 1. 章节讲义上下文截断在 **3200 字符**以内（出题场景 **4000 字符**），同时提供精简课程目录大纲让模型掌握全局；
> 2. 多轮对话历史只保留最近 **16 条**（`.slice(-16)`），并且单条历史消息限制在 **2500 字符**以内；
> 3. 每次调用都会把模型名和 `usage.total_tokens` 写入 `ai_usage_logs`，在顶栏和分析页可视化展示，方便追踪用量。

#### Q6：上游大模型响应慢、超时或者触发 429 限流时，前后端是怎么处理的？
> **参考回答**：
> - **服务端超时控制**：在 `callAiChatCompletion` 里用 `AbortController` + `setTimeout` 按任务设置差异化超时（课程生成 55s、出题 45s、对话与总结 40s），超时立即 `abort()` 并在 `finally` 中 `clearTimeout`，防止 Edge Function 长时间挂起。
> - **错误分层映射**：服务端区分 `AbortError`、网络故障、`401/403`（Key 失效）、`429`（限流/额度不足）返回明确中文错误；前端 `services/ai.ts` 中的 `extractFunctionError()` 进一步识别 Supabase SDK 的 `FunctionsHttpError`、`FunctionsRelayError`、`FunctionsFetchError`，把底层报错转成用户看得懂、能操作的提示（如重试或检查配置），并保持表单/输入框内容不丢失。

---

### C. 安全与数据库细节

#### Q7：AI 生成的 Markdown 直接用 `v-html` 渲染在页面上，如何防御 XSS 攻击？
> **参考回答**：
> 我专门封装了 `MarkdownRenderer.vue` 作为全站唯一的 Markdown 渲染出口：先由 `marked.parse` 转为 HTML，再经 **`DOMPurify.sanitize`** 清洗，除开启 `USE_PROFILES: { html: true }` 外，还显式通过 `FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form']` 纵深禁用高危标签，杜绝提示词注入或模型异常输出引发的脚本执行风险。

#### Q8：你在 `auth.ts` 的 `onAuthStateChange` 里为什么要用 `window.setTimeout(..., 0)` 延后加载 `profile`？
> **参考回答**：
> 这是 Supabase JS v2 的一个经典实战坑：`onAuthStateChange` 回调是在 Supabase Auth 内部持有会话锁的上下文中同步触发的。如果在回调里直接 `await` 调用同客户端的数据库查询，查询又会去读取当前 session token，容易和内部锁互相等待造成死锁或请求卡死。用 `setTimeout(..., 0)` 把 `loadProfile` 推迟到下一轮事件循环，既保证了状态最终一致，又彻底规避了死锁。

#### Q9：为什么 `quiz_questions` 表里没有 `user_id` 字段，它怎么保证多用户隔离？
> **参考回答**：
> `quiz_questions` 严格隶属于 `quizzes`（外键 `quiz_id ON DELETE CASCADE`），避免在子表冗余维护 `user_id` 导致数据不一致。在 RLS 策略中，我为 `quiz_questions` 的 `SELECT / INSERT / DELETE` 编写了关联子查询：
> ```sql
> EXISTS (SELECT 1 FROM public.quizzes q WHERE q.id = quiz_id AND q.user_id = auth.uid())
> ```
> 配合 `idx_quiz_questions_quiz_sort` 和 `quizzes` 主键索引，既保持了表结构范式干净，又在数据库层实现了严格隔离。

#### Q10：学习分析页和首页的“近 7 天学习时长”统计，怎么避免时区跨天误差？
> **参考回答**：
> 数据库存的是带时区的 `TIMESTAMPTZ`（UTC 存储）。如果前端直接用 `new Date(ts).toISOString().slice(0, 10)` 按天分桶，北京时间早上 00:00~07:59 的学习记录会被算到昨天。所以我写了 `toLocalDateKey(date)`，基于本地 `getFullYear() / getMonth() / getDate()` 生成 `YYYY-MM-DD` 键，先预生成连续 7 天/30 天空日期桶，再把 `lesson_progress` 中已完成记录累加进去，确保本地自然日零误差且无数据日期也能连续展示。

---

### D. 前端性能、交互与工程化

#### Q11：ECharts 在 Vue 3 中是怎么做性能优化和防内存泄漏的？
> **参考回答**：
> 在 `BaseChart.vue` 中做了三件事：
> 1. **按需引入（Tree Shaking）**：从 `echarts/core` 仅注册项目实际用到的 `LineChart`、`BarChart`、`GridComponent`、`TooltipComponent`、`CanvasRenderer`，避免把地图、3D 等无用模块打进包里。
> 2. **响应式自适应**：用 `ResizeObserver` 监听图表容器自身尺寸变化（而不只是 `window.resize`），侧边栏折叠或布局切换时图表能平滑重绘。
> 3. **资源释放**：在 `onBeforeUnmount` 中断开 `resizeObserver.disconnect()` 并调用 `chartInstance.dispose()` 置空引用，防止路由切换造成 Canvas 内存泄漏。

#### Q12：首页和分析页需要展示多张表的数据，怎么避免请求瀑布流和 N+1 查询？
> **参考回答**：
> 在 `services/analytics.ts`、`services/courses.ts`、`services/quizzes.ts` 中，把彼此独立的表查询用 **`Promise.all` 并发发出**（例如首页总览并发查课程、章节、进度、测验、作答），所有查询只 `select` 必要列（例如课程列表统计不拉取大字段 `content_md`），拿到数据后在前端用 `Map` 和 `Set` 做线性复杂度 $O(N)$ 聚合，既减少网络往返次数，又降低了传输体积。

#### Q13：你给侧边栏做的 Liquid Glass 液态玻璃边缘折射是怎么实现的？兼容性怎么处理？
> **参考回答**：
> 在 `src/composables/useLiquidGlass.ts` 中：
> 1. 通过 Canvas 计算圆角矩形边缘倒角区域（bezel）的法线方向，把 X/Y 位移编码到图像的 R/G 通道（128 为零偏移），生成位移贴图 DataURL；
> 2. 动态创建隐藏 SVG `<filter>`，用 `<feImage>` 载入贴图并交给 `<feDisplacementMap>`，通过 CSS 变量 `--glass-refraction: url(#id)` 挂到 `backdrop-filter` 上，实现边缘真实折射；
> 3. 用 `ResizeObserver` 在侧边栏尺寸变化时重算贴图，并在 `onBeforeUnmount` 自动清理滤镜与监听；
> 4. **渐进增强降级**：通过 `navigator.userAgentData` + `CSS.supports('backdrop-filter', 'url(#a) blur(1px)')` 检测 Chromium 支持，非 Chromium 浏览器自动优雅降级为纯 CSS 毛玻璃与 135° 镜面边框；同时尊重系统 `prefers-reduced-transparency: reduce` 偏好自动回退高不透明度。

#### Q14：你提到写了测试，具体测了哪些内容？为什么没装 Jest/Vitest？
> **参考回答**：
> 我在 `tests/boundary.test.ts` 中直接使用 Node 原生内置的 `node:test` 和 `node:assert`，零额外依赖、运行仅需 ~150ms。测试聚焦在最容易在线上出 Bug 的三类边界场景（共 10 个用例）：
> 1. 格式化边界：`formatMinutes` 对 `0`、负数、`NaN`、`Infinity`、小数的处理；`formatDate` 对空值与畸形日期字符串的兜底；
> 2. 安全边界：`calcSafePercentage` 防除零与夹紧 0~100%；`sanitizeSafeRedirect` 拦截开放重定向；`isValidOptionalHttpUrl` 拒绝 `javascript:` 等危险协议；
> 3. AI 响应校验边界：`validateCourseDraftOnClient` 与 `validateQuizDraftOnClient` 对缺字段、章节/题数越界、答案不在选项中、选项重复、异常时长的处理。

---

## 七、加分项：如果面试官问“这个项目还有哪些可以优化的地方？”

主动客观地说出局限和清晰的 V2 演进路线，非常能体现工程视野：

1. **AI 对话升级为 SSE 流式输出**：目前 `chat` 是非流式等待完整回复，长回答首字延迟较明显；V2 可在 Edge Function 返回 `ReadableStream`（SSE），前端逐字增量渲染 Markdown，大幅降低感知延迟。
2. **多表写入升级为 PostgreSQL RPC 事务**：将“保存课程 + 章节”“保存测验 + 题目”封装为数据库存储过程，从应用层补偿升级为严格的 ACID 原子事务。
3. **服务端限流与配额管控**：目前有 `ai_usage_logs` 审计，但缺少防刷限流；V2 可基于 `ai_usage_logs` 或 Redis/Upstash 在 Edge Function 入口增加按用户维度的频率限制与每日 Token 预算控制。
4. **长课程知识检索（RAG）**：目前助教通过截断前 3200 字注入讲义；如果未来支持上传 PDF 或超长教材，可以借助 Supabase 原生 `pgvector` 做分块向量检索，实现跨章节精准引用。
5. **E2E 自动化测试**：目前单元测试覆盖了纯函数与校验边界，V2 可补充 Playwright E2E 测试，覆盖「登录 → 生课 → 学习 → 测验 → 分析」核心主链路。
