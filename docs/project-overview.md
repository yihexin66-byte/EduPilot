# EduPilot 项目总览与架构设计

## 一、产品定位

**EduPilot（AI-Powered Learning Companion）** 是一个面向个人学习者的轻量级 SaaS AI 学习平台。  
产品聚焦个人自学最容易中断的四个痛点——“不知道学什么路径”“看文档有疑问没人问”“学完不知道掌没掌握”“缺乏学习进度反馈”，形成闭环体验：

> 创建课程（AI 生成） → 逐章阅读讲义 → 随时呼叫 AI 助教答疑 → 一键 5 题章节自测与错题复盘 → ECharts 学习趋势与 AI 总结。

---

## 二、数据库关系总览（PostgreSQL 10 张表）

```mermaid
erDiagram
  PROFILES ||--o{ COURSES : "owns"
  COURSES ||--o{ LESSONS : "contains (sort_order)"
  LESSONS ||--o{ LESSON_PROGRESS : "tracks"
  COURSES ||--o{ CONVERSATIONS : "optional context"
  CONVERSATIONS ||--o{ MESSAGES : "contains"
  COURSES ||--o{ QUIZZES : "owns"
  LESSONS ||--o{ QUIZZES : "source lesson"
  QUIZZES ||--o{ QUIZ_QUESTIONS : "has 5 questions"
  QUIZZES ||--o{ QUIZ_ATTEMPTS : "records scores"
  PROFILES ||--o{ AI_USAGE_LOGS : "audits AI calls"
```

### 设计亮点
1. **统一 UUID 主键与级联外键**：删除一门课程会自动级联清理其章节、学习进度与测验，不产生孤立脏数据；会话关联课程采用 `ON DELETE SET NULL`，删课不误删历史问答。
2. **唯一约束保证数据幂等**：
   - `lessons(course_id, sort_order)` 保证章节顺序唯一；
   - `lesson_progress(user_id, lesson_id)` 允许前端使用 `upsert` 原子更新章节学习状态。
3. **数据库触发器自动化**：
   - `on_auth_user_created`：新用户注册成功即自动写入 `public.profiles`；
   - `trg_*_updated_at`：更新资料、课程或学习进度时自动维护 `updated_at`。
4. **全表 RLS + 最小权限授权**：全部业务表启用 RLS，并通过 `EXISTS` 子查询校验跨表外键归属，配合 `authenticated` 角色最小 `GRANT` 隔离未登录访问。

---

## 三、路由架构规划

| 路径 | 布局 | 访问权限 | 核心职责 |
| --- | --- | --- | --- |
| `/login` | `AuthLayout` | 公开 | 邮箱密码登录、站内安全回跳 |
| `/register` | `AuthLayout` | 公开 | 账号注册、兼容邮箱确认提示 |
| `/app/dashboard` | `AppLayout` | 需登录 | 4 项学习 KPI、最近学习记录、近 7 天活跃条形图 |
| `/app/courses` | `AppLayout` | 需登录 | 课程搜索、学科/状态筛选、进度卡片与删除 |
| `/app/courses/create` | `AppLayout` | 需登录 | AI Course Workshop 生成、结构校验、预览微调与保存 |
| `/app/courses/:id` | `AppLayout` | 需登录 | 课程详情、编辑弹窗、状态切换与有序章节列表 |
| `/app/lessons/:id` | `AppLayout` | 需登录 | 安全 Markdown 讲义阅读、进度落库、一键生成测验与上下文助教 |
| `/app/assistant` | `AppLayout` | 需登录 | 双栏 AI 助教、课程/章节上下文联动、多轮历史持久化 |
| `/app/quizzes` | `AppLayout` | 需登录 | 测验中心、历史得分统计与动态错题本 |
| `/app/quizzes/:id` | `AppLayout` | 需登录 | 5 题单选/判断在线自测、自动计分、逐题解析与历史回溯 |
| `/app/analytics` | `AppLayout` | 需登录 | ECharts 学习趋势与成绩图表、错题统计、AI 日志与 AI 学习总结 |
| `/app/settings` | `AppLayout` | 需登录 | 昵称与头像修改、账号隔离说明与退出登录 |

---

## 四、技术选型与架构克制原则

- **为什么不单独搭建 Node.js / Express 后端？**
  个人项目与轻量 SaaS 使用 Supabase（Auth + PostgreSQL + RLS + Edge Functions）可以省去大量鉴权、ORM 与服务器运维样板代码，将精力集中在业务建模、数据安全与 AI 交互体验上。
- **为什么只建一个 `ai-service` Edge Function？**
  通过 `action` 参数统一分发 `generate_course`、`chat`、`generate_quiz`、`learning_summary`，可以集中复用 JWT 身份校验、Secrets 读取、超时控制与 `ai_usage_logs` 审计逻辑，大幅降低维护成本。
