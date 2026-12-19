# EduPilot 开发指南与代码维护规范

## 一、代码目录结构说明

```text
EduPilot/
├── docs/                           # 项目文档（架构、数据库、Edge Function、开发与部署指南）
├── public/                         # 静态资源（favicon.svg）
├── src/
│   ├── assets/styles/tokens.css    # 统一设计变量（深蓝/靛蓝/白、圆角、阴影、Liquid Glass）
│   ├── components/
│   │   ├── common/                 # 跨页面公共组件（MarkdownRenderer、BaseChart、Loading/Empty/Error、Toast）
│   │   ├── course/                 # 课程业务组件（CourseCard）
│   │   └── dashboard/              # 首页业务组件（StatCard）
│   ├── layouts/                    # 顶层布局壳（AppLayout 主工作台、AuthLayout 认证页）
│   ├── lib/supabase.ts             # Supabase Client 初始化与环境变量校验
│   ├── pages/                      # 按业务模块划分的页面组件（auth/dashboard/courses/assistant/quizzes/analytics/settings）
│   ├── router/index.ts             # 全站路由总表与异步登录拦截守卫
│   ├── services/                   # 数据访问与接口封装层（页面不直接拼凑复杂 SQL/API 调用）
│   │   ├── ai.ts                   # 统一调用 Edge Function ai-service
│   │   ├── analytics.ts            # Dashboard 与 Analytics 真实聚合统计
│   │   ├── assistant.ts            # conversations & messages CRUD
│   │   ├── auth.ts                 # Auth 登录注册与 profiles 读写
│   │   ├── courses.ts              # courses CRUD 与进度聚合
│   │   ├── lessons.ts              # 章节详情与 lesson_progress upsert
│   │   └── quizzes.ts              # 测验、题目、作答判分与动态错题本
│   ├── stores/                     # Pinia 全局状态（auth、toast、ui）
│   ├── types/                      # 领域模型（与 10 张表严格对齐）与路由类型扩展
│   └── utils/                      # 纯工具函数（format.ts、validators.ts）
├── supabase/
│   ├── migrations/                 # 标准 SQL 迁移脚本
│   ├── init_sql_editor.sql         # 可直接粘贴到 Supabase SQL Editor 的一键脚本
│   └── functions/ai-service/       # 统一 AI Edge Function（Deno）
└── tests/
    └── boundary.test.ts            # Node 原生边界条件自动化测试套件
```

---

## 二、统一 AI 接口协议（`ai-service`）

所有请求均需携带当前用户的 `Authorization: Bearer <access_token>`（使用 `supabase.functions.invoke('ai-service', { body })` 自动透传）。

| `action` | 请求参数 | 返回 `data` 结构 |
| --- | --- | --- |
| `generate_course` | `{ topic, subject, level, goal, lessonCount }` | `{ title, description, subject, level, lessons[] }` |
| `chat` | `{ message, history[], courseId?, lessonId? }` | `{ reply }` |
| `generate_quiz` | `{ lessonId }` | `{ title, course_id, lesson_id, questions[5] }` |
| `learning_summary` | `{}` | `{ summary_md }` |

---

## 三、已落地的边界条件防护清单

1. **空值与除零防护**：`formatMinutes`、`calcSafePercentage` 与 `analytics.ts` 全部拦截 `0` 分母、`NaN`、`Infinity` 与负数输入。
2. **异步并发竞态防护**：课程详情页、章节学习页、测验详情页、AI 助教切换会话与顶栏用量刷新均采用递增请求序号（`loadSeq`），防止快速切换时旧请求后返回覆盖新页面。
3. **超时与第三方异常防护**：`ai-service` 统一通过 `callAiChatCompletion` 使用 `AbortController` 超时中断（课程生成 55s，其余任务 40s），并捕获上游非 JSON 响应、401/429 限流与空内容。
4. **前后端双重校验**：课程生成强制校验 4~6 章且正文非空；测验生成强制校验 5 道题、选项去重且 `correct_answer` 必在选项中。
5. **安全边界**：
   - `MarkdownRenderer.vue` 使用 `DOMPurify` + `FORBID_TAGS` 拦截 `<script>` / `<iframe>` 等高风险标签；
   - `LoginPage.vue` 使用 `sanitizeSafeRedirect` 拦截 `//evil.com` 等开放重定向；
   - `SettingsPage.vue` 使用 `isValidOptionalHttpUrl` 拦截 `javascript:` 等非 HTTP 协议头像链接；
   - 服务端 `ai-service` 对传入的 `courseId` / `lessonId` 执行 UUID 正则校验。

---

## 四、常用研发命令

```powershell
# 启动本地开发
npm run dev

# 运行边界条件单元测试（零额外依赖，基于 Node 内置 node:test）
npm test

# TypeScript 类型检查 + 生产构建
npm run build

# 本地预览生产构建产物
npm run preview
```
