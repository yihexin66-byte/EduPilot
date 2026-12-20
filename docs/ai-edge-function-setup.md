# EduPilot AI Edge Function 部署与 Secrets 配置指南（Phase 3 & Phase 4）

EduPilot 的所有 AI 能力（课程生成 `generate_course`、AI 助教对话 `chat` 等）均通过统一的 Supabase Edge Function（`ai-service`）在服务端调用。  
这样设计的核心目的只有一个：**让 `AI_API_KEY` 永远留在服务端 Secrets 中，绝不暴露给浏览器前端，同时验证用户身份、按 RLS 读取课程/章节上下文并记录 `ai_usage_logs`。**

---

## 一、配置 AI 服务端 Secrets（只需做一次）

1. 打开你的 Supabase 项目控制台。
2. 点击左侧导航栏的 **Edge Functions** → **Secrets**（或 **Project Settings → Edge Functions**）。
3. 依次添加以下 **3 个环境变量**：

| Secret 名称 | 说明 | 示例值 |
| --- | --- | --- |
| `AI_API_BASE_URL` | OpenAI 兼容接口的基础地址 | 见下方常用厂商示例 |
| `AI_API_KEY` | 你的 AI 平台 API Key | `sk-xxxxxxxx`（仅保存在服务端） |
| `AI_MODEL` | 使用的模型名称 | 见下方常用厂商示例 |

### 常见 OpenAI 兼容服务参考配置

- **DeepSeek（推荐）**：
  - `AI_API_BASE_URL`：`https://api.deepseek.com`（也兼容 `https://api.deepseek.com/v1`）
  - `AI_MODEL`：`deepseek-flash`（官方 API 调用名，对应最新 `DeepSeek-V4.1-Flash-1214`；`ai-service` 已自动为 V4/Flash 关闭默认思考模式以提速并让 `temperature` 生效）
- **阿里云百炼（通义千问 Qwen）**：
  - `AI_API_BASE_URL`：`https://dashscope.aliyuncs.com/compatible-mode/v1`
  - `AI_MODEL`：`qwen-plus`
- **OpenAI 官方**：
  - `AI_API_BASE_URL`：`https://api.openai.com/v1`
  - `AI_MODEL`：`gpt-4o-mini`
- **硅基流动（SiliconFlow）**：
  - `AI_API_BASE_URL`：`https://api.siliconflow.cn/v1`
  - `AI_MODEL`：`Qwen/Qwen2.5-7B-Instruct`（或你账号支持的其他模型）

> ⚠️ 请务必点击 **Save** 保存所有 Secrets，切勿把 `AI_API_KEY` 写入本地 `.env.local` 或提交到 GitHub。

---

## 二、部署 `ai-service` Edge Function（两种方式任选其一）

### 方式 A：直接在 Supabase 网页后台部署（推荐新手，免装 CLI）

1. 在 Supabase 左侧点击 **Edge Functions**。
2. 点击 **Deploy a new function** → 选择 **Via Editor**（网页代码编辑器）。
3. 函数名称（Function name）严格填写：`ai-service`。
4. 打开本项目的 [supabase/functions/ai-service/index.ts](../supabase/functions/ai-service/index.ts)，全选复制并覆盖粘贴到网页编辑器中。
5. 点击右下角 **Deploy function** 等待部署完成。
6. 部署成功后，进入 `ai-service` 的 **Details / Settings** 标签页，将网关选项 **Verify JWT with legacy secret**（如果存在）切换为关闭（OFF）：
   - **为什么安全？** 新版 Supabase Auth 使用非对称密钥体系，网关的旧版 JWT 校验可能误拦新令牌；而我们的 `ai-service/index.ts` 代码内部第 212 行已显式调用 `userClient.auth.getUser(jwt)` 严格校验用户身份，未登录或伪造令牌一律返回 `401`。

---

### 方式 B：使用 Supabase CLI 一键部署

如果你本机已登录 Supabase CLI，可在项目根目录运行：

```powershell
# 1. 登录并关联你的 Supabase 项目（project-ref 为你 URL 中 .supabase.co 前的那串字母）
npx supabase login
npx supabase link --project-ref wrjsdzxizrjwelmxonzg

# 2. 写入服务端 Secrets（请替换为你自己的真实值）
npx supabase secrets set AI_API_BASE_URL="https://api.deepseek.com" AI_API_KEY="你的真实APIKey" AI_MODEL="deepseek-flash"

# 3. 部署 ai-service（由函数内 auth.getUser(jwt) 执行严格身份校验）
npx supabase functions deploy ai-service --no-verify-jwt
```

---

## 三、端到端验收测试清单

1. 登录 EduPilot，进入 **AI Course Workshop**（`/app/courses/create`）。
2. 输入主题（或点击快捷示例，如“JavaScript 从零到入门”），点击 **开始 AI 生成课程**。
3. 等待 15~40 秒，右侧应展示 AI 真实生成的 4~6 章结构化大纲与完整 Markdown 讲义，顶部显示真实模型名与 Token 消耗。
4. 点击 **确认并保存课程**，页面自动跳转到新课程详情页（`/app/courses/:id`）。
5. 依次验证：
   - 刷新课程详情页，课程与按顺序排列的章节依然存在；
   - 点击 **编辑课程** 修改标题或切换状态，刷新页面确认已保存；
   - 进入第 1 章阅读讲义，点击 **标记为已完成**，返回课程详情页确认进度条真实更新；
   - 在 Supabase 控制台 **Table Editor** 查看 `courses`、`lessons`、`lesson_progress` 与 `ai_usage_logs`，确认均已写入属于当前 `user_id` 的真实记录。

---

## 四、后续阶段更新 `ai-service` 代码与 Phase 4 验收清单

每当我们在 `supabase/functions/ai-service/index.ts` 中新增一个 `action`（例如 Phase 4 新增 `chat`、Phase 5 新增 `generate_quiz`）时，无需重新配置 Secrets，只需重新部署：

- **网页后台方式**：打开 Supabase **Edge Functions → `ai-service` → Code**，将最新 [supabase/functions/ai-service/index.ts](../supabase/functions/ai-service/index.ts) 全选覆盖粘贴并点击 **Deploy**。
- **CLI 方式**：在项目根目录执行 `npx supabase functions deploy ai-service --no-verify-jwt`。

### Phase 4（AI 助教对话）验收测试清单

1. 进入 **AI 助教**（`/app/assistant`），确认顶部课程上下文下拉框列出你账号下的真实课程。
2. 直接发送问题或点击快捷提问（**通俗解释 / 举例说明 / 深入讲解**），确认左侧自动新增会话并命名、右侧展示真实 AI 的 Markdown 回复，且按 `F5` 刷新后历史会话与消息依然完整保留。
3. 从课程详情页或章节学习页点击进入助教，确认自动携带对应课程/章节上下文。
4. 验证 **清空对话** 与 **删除会话**，并在 Supabase **Table Editor** 查看 `conversations`、`messages`、`ai_usage_logs`（`action = 'chat'`）。

### Phase 5（AI 智能测验）验收测试清单

重新部署最新 `ai-service/index.ts`（含 `action: "generate_quiz"`）后：
1. 打开任意课程章节（`/app/lessons/:id`），点击右侧 **生成本节 5 道 AI 练习题**，等待 10~25 秒自动跳转至 `/app/quizzes/:id`。
2. 确认页面加载出 5 道紧扣本章节讲义的单选题与判断题，全部作答后点击 **提交测验并查看解析**。
3. 确认立即展示得分、正确答案与逐题解析；刷新页面后点击“查看上次得分”可还原历史解析。
4. 进入 **Quizzes**（`/app/quizzes`），确认顶部统计真实更新，答错的题目自动出现在 **错题本记录** 中；重新作答并全对后，错题自动移出。
5. 在 Supabase **Table Editor** 核对 `quizzes`、`quiz_questions`、`quiz_attempts` 和 `ai_usage_logs`（`action = 'generate_quiz'`）。

### Phase 6（学习数据分析与 AI 学习总结）验收测试清单

重新部署最新 `ai-service/index.ts`（含全部 4 个任务：`generate_course`、`chat`、`generate_quiz`、`learning_summary`）后：
1. 进入 **Overview**（`/app/dashboard`），核对课程总数、已完成章节数、累计时长、测验平均分、最近学习记录与近 7 天学习柱状图均与数据库真实记录一致。
2. 进入 **Learning Analytics**（`/app/analytics`），核对 ECharts 学习趋势折线图（近 7/30 天）、测验得分变化柱状图、课程完成率、各课程错题统计、最近学习活动和 `ai_usage_logs` 表均为真实数据。
3. 点击 **生成 AI 学习总结**，验证 AI 结合本人真实进度与错题生成 Markdown 复盘建议，且顶部 AI 调用计数同步增加。
