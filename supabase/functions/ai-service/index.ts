// ============================================================================
// EduPilot 统一 AI 服务端入口（Supabase Edge Function: ai-service）
// 运行环境：Deno（Supabase Edge Functions）
// 已实现任务（全部 4 项均已就绪）：
// - generate_course（Phase 3）：生成 4~6 章结构化课程 JSON
// - chat（Phase 4）：结合课程/章节上下文与多轮历史的 AI 智能助教对话
// - generate_quiz（Phase 5）：根据指定章节讲义生成 5 道单选与判断题 JSON
// - learning_summary（Phase 6）：基于用户真实学习数据进行阶段性总结与建议
// 安全与边界防护（Phase 7 加固）：
// 1. 强制校验用户 JWT 身份（supabase.auth.getUser），拒绝未登录调用。
// 2. AI_API_BASE_URL、AI_API_KEY、AI_MODEL 全部来自服务端 Secrets，严禁泄露或打印密钥。
// 3. 统一使用 AbortController 超时控制（防止第三方大模型长时间挂起）。
// 4. 对第三方响应 JSON、字段边界、UUID 参数、重复选项执行严格校验，绝不伪造成功结果。
// ============================================================================

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type CourseLevel = 'beginner' | 'intermediate' | 'advanced'
type QuizQuestionType = 'single_choice' | 'true_false'

interface GenerateCourseInput {
  topic: string
  subject: string
  level: CourseLevel
  goal: string
  lessonCount: number
}

interface GeneratedLesson {
  title: string
  summary: string
  content_md: string
  estimated_minutes: number
}

interface GeneratedCourse {
  title: string
  description: string
  subject: string
  level: CourseLevel
  lessons: GeneratedLesson[]
}

interface ChatHistoryItem {
  role: 'user' | 'assistant'
  content: string
}

interface ChatInput {
  message: string
  history: ChatHistoryItem[]
  courseId: string | null
  lessonId: string | null
}

interface GeneratedQuizQuestion {
  question_type: QuizQuestionType
  question_text: string
  options: string[]
  correct_answer: string
  explanation: string
}

interface GeneratedQuiz {
  title: string
  questions: GeneratedQuizQuestion[]
}

/** 校验可选 UUID 字符串，防止恶意或畸形参数触发数据库语法错误 */
function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value)
}

/** 统一 JSON 响应辅助函数 */
function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    },
  })
}

/** 读取并校验 OpenAI 兼容接口配置（来自 Edge Functions Secrets） */
function getAiConfig() {
  const rawBaseUrl = (Deno.env.get('AI_API_BASE_URL') ?? '').trim()
  const apiKey = (Deno.env.get('AI_API_KEY') ?? '').trim()
  const model = (Deno.env.get('AI_MODEL') ?? '').trim()

  const missing: string[] = []
  if (!rawBaseUrl) missing.push('AI_API_BASE_URL')
  if (!apiKey) missing.push('AI_API_KEY')
  if (!model) missing.push('AI_MODEL')

  if (missing.length > 0) {
    throw new Error(
      `服务端尚未配置必要的 AI Secrets：${missing.join('、')}。请在 Supabase Edge Functions Secrets 中配置后重试。`,
    )
  }

  const cleaned = rawBaseUrl.replace(/\/+$/, '')
  const chatEndpoint = cleaned.endsWith('/chat/completions')
    ? cleaned
    : `${cleaned}/chat/completions`

  return { chatEndpoint, apiKey, model }
}

/** 判断是否为默认开启思考模式的 DeepSeek V4 / Flash 系列模型 */
function isDeepSeekV4Model(model: string): boolean {
  return /(^|\/)deepseek-(flash|v4)/i.test(model.trim())
}

/**
 * 统一的 OpenAI 兼容接口调用封装：
 * - 内置 AbortController 超时中断，避免上游大模型无响应时无限挂起
 * - 统一处理网络异常、非 2xx 状态、非 JSON 异常体与空回复
 */
async function callAiChatCompletion(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature: number
  jsonMode?: boolean
  timeoutMs?: number
  taskLabel: string
}): Promise<{ content: string; model: string; totalTokens: number | null }> {
  const { chatEndpoint, apiKey, model } = getAiConfig()
  const timeoutMs = params.timeoutMs ?? 60_000

  const controller = new AbortController()
  const timerId = setTimeout(() => controller.abort(), timeoutMs)

  let aiResponse: Response
  try {
    const requestPayload: Record<string, unknown> = {
      model,
      temperature: params.temperature,
      messages: params.messages,
    }
    if (params.jsonMode) {
      requestPayload.response_format = { type: 'json_object' }
    }
    // DeepSeek V4 / Flash（如 deepseek-flash -> DeepSeek-V4.1-Flash-1214）默认开启思考模式，
    // 会忽略 temperature 并显著增加延迟与 Token 消耗；显式关闭以兼顾速度、成本与 JSON 稳定性。
    if (isDeepSeekV4Model(model)) {
      requestPayload.thinking = { type: 'disabled' }
    }

    aiResponse = await fetch(chatEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(requestPayload),
      signal: controller.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(`${params.taskLabel}超时（超过 ${Math.round(timeoutMs / 1000)} 秒），请稍后重试。`)
    }
    throw new Error(`${params.taskLabel}网络连接上游 AI 服务失败，请检查网络或 AI_API_BASE_URL 配置。`)
  } finally {
    clearTimeout(timerId)
  }

  if (!aiResponse.ok) {
    const errText = await aiResponse.text().catch(() => '')
    console.error(`AI provider error [${params.taskLabel}] status:`, aiResponse.status, errText.slice(0, 300))
    if (aiResponse.status === 401 || aiResponse.status === 403) {
      throw new Error('AI 服务鉴权失败，请检查 Supabase Secrets 中的 AI_API_KEY 是否有效。')
    }
    if (aiResponse.status === 429) {
      throw new Error('上游 AI 服务触发限流或额度不足，请稍后重试。')
    }
    throw new Error(`${params.taskLabel}失败（HTTP ${aiResponse.status}），请稍后重试。`)
  }

  let completion: Record<string, unknown>
  try {
    completion = (await aiResponse.json()) as Record<string, unknown>
  } catch {
    throw new Error(`${params.taskLabel}失败：上游 AI 返回了非 JSON 响应，请稍后重试。`)
  }

  const choices = Array.isArray(completion?.choices) ? completion.choices : []
  const firstChoice = choices[0] as { message?: { content?: unknown } } | undefined
  const rawContent = firstChoice?.message?.content

  if (typeof rawContent !== 'string' || !rawContent.trim()) {
    throw new Error(`${params.taskLabel}未返回有效内容，请重试。`)
  }

  const usage = completion?.usage as { total_tokens?: unknown } | undefined
  const rawTokens = usage?.total_tokens
  const totalTokens =
    typeof rawTokens === 'number' && Number.isFinite(rawTokens) && rawTokens >= 0
      ? Math.round(rawTokens)
      : null

  return {
    content: rawContent.trim(),
    model,
    totalTokens,
  }
}

/** 从模型输出文本中提取并解析 JSON（兼容模型偶尔包裹 ```json 代码块的情况） */
function parseJsonFromModelOutput(rawText: string): unknown {
  const trimmed = rawText.trim()
  try {
    return JSON.parse(trimmed)
  } catch {
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
    if (fenceMatch?.[1]) {
      return JSON.parse(fenceMatch[1].trim())
    }
    const start = trimmed.indexOf('{')
    const end = trimmed.lastIndexOf('}')
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1))
    }
    throw new Error('AI 返回内容不是合法的 JSON 格式，请重试。')
  }
}

/** 严格校验 AI 生成课程的 JSON 数据结构 */
function validateGeneratedCourse(
  raw: unknown,
  fallbackSubject: string,
  fallbackLevel: CourseLevel,
): GeneratedCourse {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI 返回的课程数据格式无效（非对象）。')
  }

  const obj = raw as Record<string, unknown>
  const title = typeof obj.title === 'string' ? obj.title.trim() : ''
  const description = typeof obj.description === 'string' ? obj.description.trim() : ''
  const subject =
    typeof obj.subject === 'string' && obj.subject.trim()
      ? obj.subject.trim()
      : fallbackSubject

  const allowedLevels: CourseLevel[] = ['beginner', 'intermediate', 'advanced']
  const level = allowedLevels.includes(obj.level as CourseLevel)
    ? (obj.level as CourseLevel)
    : fallbackLevel

  if (!title || !description) {
    throw new Error('AI 返回的课程缺少标题（title）或简介（description）。')
  }

  if (!Array.isArray(obj.lessons) || obj.lessons.length < 4 || obj.lessons.length > 6) {
    throw new Error(
      `AI 生成的章节数量不符合要求（需 4~6 章，当前收到 ${Array.isArray(obj.lessons) ? obj.lessons.length : 0} 章），请重试。`,
    )
  }

  const lessons: GeneratedLesson[] = obj.lessons.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`第 ${idx + 1} 章数据格式无效。`)
    }
    const row = item as Record<string, unknown>
    const lessonTitle = typeof row.title === 'string' ? row.title.trim() : ''
    const summary = typeof row.summary === 'string' ? row.summary.trim() : ''
    const contentMd = typeof row.content_md === 'string' ? row.content_md.trim() : ''
    const minutesNum = Number(row.estimated_minutes)
    const estimatedMinutes =
      Number.isFinite(minutesNum) && minutesNum >= 5 && minutesNum <= 180
        ? Math.round(minutesNum)
        : 20

    if (!lessonTitle || !summary || contentMd.length < 40) {
      throw new Error(`第 ${idx + 1} 章缺少完整标题、摘要或教学正文，请重新生成。`)
    }

    return {
      title: lessonTitle,
      summary,
      content_md: contentMd,
      estimated_minutes: estimatedMinutes,
    }
  })

  return { title, description, subject, level, lessons }
}

/** 严格校验 AI 生成的 5 道测验题目 JSON 结构 */
function validateGeneratedQuiz(raw: unknown, fallbackTitle: string): GeneratedQuiz {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI 返回的测验数据格式无效（非对象）。')
  }

  const obj = raw as Record<string, unknown>
  const title =
    typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : fallbackTitle

  if (!Array.isArray(obj.questions) || obj.questions.length !== 5) {
    throw new Error(
      `AI 生成的题目数量必须为 5 道（当前收到 ${Array.isArray(obj.questions) ? obj.questions.length : 0} 道），请重试。`,
    )
  }

  const questions: GeneratedQuizQuestion[] = obj.questions.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`第 ${idx + 1} 题格式无效。`)
    }
    const row = item as Record<string, unknown>
    const qType = row.question_type as QuizQuestionType
    if (qType !== 'single_choice' && qType !== 'true_false') {
      throw new Error(`第 ${idx + 1} 题的题型不受支持（仅允许 single_choice 或 true_false）。`)
    }

    const questionText = typeof row.question_text === 'string' ? row.question_text.trim() : ''
    const explanation = typeof row.explanation === 'string' ? row.explanation.trim() : ''
    let options = Array.isArray(row.options)
      ? Array.from(
          new Set(
            row.options
              .map((opt) => (typeof opt === 'string' ? opt.trim() : String(opt ?? '').trim()))
              .filter(Boolean),
          ),
        )
      : []
    let correctAnswer =
      typeof row.correct_answer === 'string' ? row.correct_answer.trim() : ''

    if (!questionText || !explanation) {
      throw new Error(`第 ${idx + 1} 题缺少题干或答案解析。`)
    }

    if (qType === 'true_false') {
      options = ['正确', '错误']
      const normalized = correctAnswer.toLowerCase()
      if (normalized === 'true' || correctAnswer === '对' || correctAnswer === '正确') {
        correctAnswer = '正确'
      } else if (normalized === 'false' || correctAnswer === '错' || correctAnswer === '错误') {
        correctAnswer = '错误'
      }
      if (!options.includes(correctAnswer)) {
        throw new Error(`第 ${idx + 1} 道判断题的正确答案无效（需为“正确”或“错误”）。`)
      }
    } else {
      if (options.length < 2) {
        throw new Error(`第 ${idx + 1} 道单选题有效不重复选项不足。`)
      }
      if (!options.includes(correctAnswer) && /^[A-D]$/i.test(correctAnswer)) {
        const letterIdx = correctAnswer.toUpperCase().charCodeAt(0) - 65
        if (options[letterIdx]) {
          correctAnswer = options[letterIdx]!
        }
      }
      if (!options.includes(correctAnswer)) {
        throw new Error(`第 ${idx + 1} 道单选题的正确答案不在选项列表中，请重试。`)
      }
    }

    return {
      question_type: qType,
      question_text: questionText,
      options,
      correct_answer: correctAnswer,
      explanation,
    }
  })

  return { title, questions }
}

/** 任务 1：生成结构化课程（action: "generate_course"） */
async function handleGenerateCourse(input: GenerateCourseInput) {
  const levelMap: Record<CourseLevel, string> = {
    beginner: '初学者（零基础或刚入门，语言务必通俗易懂，多用生活类比）',
    intermediate: '进阶学习者（有基础，注重原理拆解与实战规范）',
    advanced: '深入实战者（关注架构权衡、边界问题与最佳实践）',
  }

  const systemPrompt = `你是 EduPilot 的资深课程设计师兼技术导师。请严格按照用户的学习需求，设计一门结构清晰、通俗易懂、包含真实案例的高质量在线学习课程。

要求：
1. 必须严格输出一个纯 JSON 对象，不要附加任何额外说明文字。
2. 章节数量严格等于用户要求的章节数（4 至 6 章），层层递进。
3. 每个章节的 content_md 必须是内容扎实的 Markdown 讲义（至少包含：核心概念通俗解释、一个实际案例或可理解的代码/操作示例、常见误区提示与小结），严禁只简单罗列几条知识点。
4. JSON 结构必须严格匹配以下字段：
{
  "title": "课程标题",
  "description": "1~2 句清晰的课程简介",
  "subject": "学科分类",
  "level": "beginner | intermediate | advanced",
  "lessons": [
    {
      "title": "第 1 章：章节标题",
      "summary": "本章节一句话核心摘要",
      "content_md": "完整的 Markdown 教学内容",
      "estimated_minutes": 20
    }
  ]
}`

  const userPrompt = `请为我生成课程：
- 课程主题：${input.topic}
- 学科分类：${input.subject}
- 当前学习水平：${levelMap[input.level]}（输出 JSON 中 level 字段请保持为 "${input.level}"）
- 学习目标：${input.goal}
- 章节数量：严格生成 ${input.lessonCount} 个章节`

  const { content, model, totalTokens } = await callAiChatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.6,
    jsonMode: true,
    timeoutMs: 90_000,
    taskLabel: 'AI 课程生成',
  })

  const parsed = parseJsonFromModelOutput(content)
  const course = validateGeneratedCourse(parsed, input.subject, input.level)
  return { course, model, totalTokens }
}

/** 为 AI 助教按 RLS 安全加载关联课程与章节上下文 */
async function buildTutorContextText(
  userClient: SupabaseClient,
  courseId: string | null,
  lessonId: string | null,
): Promise<string> {
  const parts: string[] = []
  let resolvedCourseId = courseId

  if (lessonId) {
    const { data: lesson } = await userClient
      .from('lessons')
      .select('title, summary, content_md, course_id')
      .eq('id', lessonId)
      .maybeSingle()

    if (lesson) {
      resolvedCourseId = resolvedCourseId ?? (lesson.course_id as string)
      const snippet = String(lesson.content_md ?? '').slice(0, 3200)
      parts.push(
        `【当前正在学习的章节】\n章节标题：${lesson.title}\n章节摘要：${lesson.summary}\n章节讲义节选：\n${snippet}`,
      )
    }
  }

  if (resolvedCourseId) {
    const { data: course } = await userClient
      .from('courses')
      .select('title, description, subject, level')
      .eq('id', resolvedCourseId)
      .maybeSingle()

    if (course) {
      const { data: outline } = await userClient
        .from('lessons')
        .select('sort_order, title, summary')
        .eq('course_id', resolvedCourseId)
        .order('sort_order', { ascending: true })

      const outlineText = (outline ?? [])
        .map((row) => `${row.sort_order}. ${row.title}（${row.summary}）`)
        .join('\n')

      parts.unshift(
        `【关联课程信息】\n课程名称：${course.title}\n学科分类：${course.subject}\n学习水平：${course.level}\n课程简介：${course.description}${outlineText ? `\n课程目录：\n${outlineText}` : ''}`,
      )
    }
  }

  return parts.join('\n\n')
}

/** 任务 2：AI 智能助教对话（action: "chat"） */
async function handleTutorChat(userClient: SupabaseClient, input: ChatInput) {
  const contextText = await buildTutorContextText(userClient, input.courseId, input.lessonId)

  const systemPrompt = `你是 EduPilot 的 AI 智能助教，专门陪伴个人学习者高效理解知识。

请严格遵守以下教学原则：
1. 默认使用初学者能够轻松理解的通俗中文讲解，避免晦涩堆砌术语；涉及专业名词时顺带用日常类比解释。
2. 不要只直接抛出结论或答案，一定要讲清楚“为什么”和背后的核心思路。
3. 适当结合具体、贴近实战的小案例或简洁代码块（使用 Markdown 格式与带语言标记的代码块）。
4. 当提供了【关联课程信息】或【当前正在学习的章节】时，课程相关问题必须优先结合这些内容作答。
5. 如果发现学习者的提问中包含概念误解或逻辑错误，请温和、明确地指出并帮其纠正。
6. 如果遇到不确定或超出上下文范围的问题，请坦诚说明，绝对不要编造知识或虚构 API。${
    contextText
      ? `\n\n以下是学习者当前关联的课程与章节上下文，请优先参考：\n\n${contextText}`
      : ''
  }`

  const safeHistory = input.history
    .filter(
      (item) =>
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string' &&
        item.content.trim().length > 0,
    )
    .slice(-16)
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, 2500),
    }))

  const { content, model, totalTokens } = await callAiChatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      ...safeHistory,
      { role: 'user', content: input.message },
    ],
    temperature: 0.5,
    timeoutMs: 60_000,
    taskLabel: 'AI 助教回复',
  })

  return { reply: content, model, totalTokens }
}

/** 任务 3：根据章节讲义生成 5 道自测题（action: "generate_quiz"） */
async function handleGenerateQuiz(userClient: SupabaseClient, lessonId: string) {
  const { data: lesson, error: lessonError } = await userClient
    .from('lessons')
    .select('id, course_id, title, summary, content_md')
    .eq('id', lessonId)
    .maybeSingle()

  if (lessonError || !lesson) {
    throw new Error('未找到对应章节，或你没有权限访问该章节。')
  }

  const { data: course } = await userClient
    .from('courses')
    .select('id, title, subject, level')
    .eq('id', lesson.course_id)
    .maybeSingle()

  const contentSnippet = String(lesson.content_md ?? '').slice(0, 4000)

  const systemPrompt = `你是 EduPilot 的专业教学命题老师。请根据给定的课程章节讲义，为学习者设计一套高质量的自测练习题。

严格要求：
1. 必须输出纯 JSON 对象，不要附加任何多余说明。
2. 题目总数严格等于 5 道，包含 3 道单选题（single_choice）和 2 道判断题（true_false）。
3. 单选题（single_choice）提供 4 个互不重复且区分度清晰的选项（options 数组，不要加多余 "A. " 前缀），correct_answer 必须与 options 中某一项完全一致。
4. 判断题（true_false）的 options 固定为 ["正确", "错误"]，correct_answer 必须是 "正确" 或 "错误"。
5. 每道题的 explanation 必须用初学者易懂的语言讲清原因，并指出易错点。
6. 题目内容必须紧扣提供的章节讲义，不得编造讲义之外的偏题怪题。
7. 严格遵循以下 JSON 结构：
{
  "title": "测验标题",
  "questions": [
    {
      "question_type": "single_choice",
      "question_text": "题干内容",
      "options": ["选项1", "选项2", "选项3", "选项4"],
      "correct_answer": "选项2",
      "explanation": "清晰易懂的答案解析"
    },
    {
      "question_type": "true_false",
      "question_text": "判断题题干陈述",
      "options": ["正确", "错误"],
      "correct_answer": "正确",
      "explanation": "清晰易懂的答案解析"
    }
  ]
}`

  const userPrompt = `请根据以下章节内容生成 5 道自测练习题：
- 所属课程：${course?.title ?? '未命名课程'}（学科：${course?.subject ?? '综合'}，难度：${course?.level ?? 'beginner'}）
- 章节标题：${lesson.title}
- 章节摘要：${lesson.summary}
- 章节讲义正文：
${contentSnippet}`

  const { content, model, totalTokens } = await callAiChatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.4,
    jsonMode: true,
    timeoutMs: 60_000,
    taskLabel: 'AI 章节出题',
  })

  const parsed = parseJsonFromModelOutput(content)
  const fallbackTitle = `${lesson.title} · 章节自测`
  const quiz = validateGeneratedQuiz(parsed, fallbackTitle)

  return {
    quiz,
    courseId: lesson.course_id as string,
    lessonId: lesson.id as string,
    model,
    totalTokens,
  }
}

/** 任务 4：基于真实学习记录生成 AI 阶段学习总结（action: "learning_summary"） */
async function handleLearningSummary(userClient: SupabaseClient) {
  const [coursesRes, lessonsRes, progressRes, quizzesRes, questionsRes, attemptsRes] =
    await Promise.all([
      userClient.from('courses').select('id, title, subject, level, status'),
      userClient.from('lessons').select('id, course_id, title, estimated_minutes'),
      userClient.from('lesson_progress').select('lesson_id, status, completed_at'),
      userClient.from('quizzes').select('id, course_id, title'),
      userClient.from('quiz_questions').select('id, quiz_id, question_text, correct_answer'),
      userClient
        .from('quiz_attempts')
        .select('id, quiz_id, answers, score, total_questions, created_at')
        .order('created_at', { ascending: false }),
    ])

  const courses = coursesRes.data ?? []
  const lessons = lessonsRes.data ?? []
  const progressRows = progressRes.data ?? []
  const quizzes = quizzesRes.data ?? []
  const questions = questionsRes.data ?? []
  const attempts = attemptsRes.data ?? []

  if (courses.length === 0 && progressRows.length === 0 && attempts.length === 0) {
    throw new Error('你还没有足够的学习数据。请先创建课程并完成至少一个章节或测验，再来生成 AI 学习总结。')
  }

  const completedIds = new Set(
    progressRows.filter((p) => p.status === 'completed').map((p) => p.lesson_id as string),
  )

  const totalStudyMinutes = lessons
    .filter((l) => completedIds.has(l.id as string))
    .reduce((sum, l) => sum + Math.max(0, Number(l.estimated_minutes ?? 0) || 0), 0)

  const avgScore =
    attempts.length > 0
      ? Math.round(
          attempts.reduce((sum, a) => sum + Number(a.score ?? 0), 0) / attempts.length,
        )
      : null

  const courseLines = courses.map((c) => {
    const cLessons = lessons.filter((l) => l.course_id === c.id)
    const done = cLessons.filter((l) => completedIds.has(l.id as string)).length
    const rate = cLessons.length > 0 ? Math.round((done / cLessons.length) * 100) : 0
    return `- 《${c.title}》（${c.subject} / ${c.level}）：已完成 ${done}/${cLessons.length} 章（${rate}%）`
  })

  const wrongSamples: string[] = []
  for (const quiz of quizzes) {
    const latestAttempt = attempts.find((a) => a.quiz_id === quiz.id)
    if (!latestAttempt) continue
    const ansMap = (latestAttempt.answers ?? {}) as Record<string, string>
    const qList = questions.filter((q) => q.quiz_id === quiz.id)
    for (const q of qList) {
      const chosen = ansMap[q.id as string]
      if (chosen && chosen !== q.correct_answer) {
        wrongSamples.push(`《${quiz.title}》：${q.question_text}`)
      }
    }
  }

  const systemPrompt = `你是 EduPilot 的个人学习分析教练。请根据学习者的真实学习统计数据，生成一份简洁、温暖、可落地的 Markdown 阶段学习总结。

要求：
1. 严格基于提供的真实数据做分析，不得编造不存在的课程或分数。
2. 结构清晰，使用 Markdown 小标题与要点列表，包含三个部分：
   - **学习进展亮点**：肯定已完成的学习成果与投入；
   - **薄弱环节提醒**：结合未完成课程与错题（若无错题则给予鼓励并提醒保持节奏）；
   - **接下来 3 条具体行动建议**：给出初学者容易立刻执行的小步建议。
3. 字数控制在 300~500 字，直观好读。`

  const userPrompt = `以下是我的真实学习统计数据：
- 我的课程总数：${courses.length} 门
- 已完成章节数：${completedIds.size} / ${lessons.length} 章
- 累计学习时长：约 ${totalStudyMinutes} 分钟
- 测验提交次数：${attempts.length} 次，测验平均分：${avgScore !== null ? `${avgScore} 分` : '暂无测验成绩'}

各课程完成情况：
${courseLines.length > 0 ? courseLines.join('\n') : '暂无课程'}

当前待复盘错题（最多列举 6 道）：
${wrongSamples.length > 0 ? wrongSamples.slice(0, 6).map((s) => `- ${s}`).join('\n') : '暂无未掌握错题'}`

  const { content, model, totalTokens } = await callAiChatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.5,
    timeoutMs: 60_000,
    taskLabel: 'AI 学习总结',
  })

  return { summaryMd: content, model, totalTokens }
}

/** 统一记录 AI 调用日志（写日志失败不阻断核心响应，仅打印告警） */
async function recordAiUsage(
  userClient: SupabaseClient,
  userId: string,
  action: 'generate_course' | 'chat' | 'generate_quiz' | 'learning_summary',
  model: string,
  totalTokens: number | null,
) {
  const { error } = await userClient.from('ai_usage_logs').insert({
    user_id: userId,
    action,
    model,
    total_tokens: totalTokens,
  })
  if (error) {
    console.error(`Failed to insert ai_usage_logs (${action}):`, error.message)
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: '仅支持 POST 请求。' }, 405)
  }

  try {
    // 1. 校验请求身份（必须携带有效登录用户 JWT）
    const authHeader = req.headers.get('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: '未检测到登录身份令牌，请先登录后再调用 AI 服务。' }, 401)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseKey =
      Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? ''
    if (!supabaseUrl || !supabaseKey) {
      return jsonResponse({ error: 'Supabase 运行环境配置缺失。' }, 500)
    }

    const userClient = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim()
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser(jwt)

    if (authError || !user) {
      return jsonResponse({ error: '登录状态已失效，请重新登录后重试。' }, 401)
    }

    // 2. 解析并校验请求体
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
    if (!body || typeof body.action !== 'string') {
      return jsonResponse({ error: '请求参数无效：缺少 action 字段。' }, 400)
    }

    const action = body.action

    // 3. 分发 generate_course 任务
    if (action === 'generate_course') {
      const topic = typeof body.topic === 'string' ? body.topic.trim() : ''
      const subject = typeof body.subject === 'string' ? body.subject.trim() : '综合学习'
      const goal = typeof body.goal === 'string' ? body.goal.trim() : ''
      const rawLevel = body.level as CourseLevel
      const level: CourseLevel = ['beginner', 'intermediate', 'advanced'].includes(rawLevel)
        ? rawLevel
        : 'beginner'
      const rawCount = Number(body.lessonCount ?? 5)
      const lessonCount = Number.isFinite(rawCount)
        ? Math.min(6, Math.max(4, Math.round(rawCount)))
        : 5

      if (topic.length < 2 || topic.length > 100) {
        return jsonResponse({ error: '课程主题长度需在 2 至 100 个字符之间。' }, 400)
      }
      if (goal.length < 4 || goal.length > 600) {
        return jsonResponse({ error: '学习目标长度需在 4 至 600 个字符之间。' }, 400)
      }

      const { course, model, totalTokens } = await handleGenerateCourse({
        topic,
        subject,
        level,
        goal,
        lessonCount,
      })

      await recordAiUsage(userClient, user.id, 'generate_course', model, totalTokens)

      return jsonResponse({
        success: true,
        data: course,
        usage: { model, total_tokens: totalTokens },
      })
    }

    // 4. 分发 chat 任务
    if (action === 'chat') {
      const message = typeof body.message === 'string' ? body.message.trim() : ''
      const history = Array.isArray(body.history) ? (body.history as ChatHistoryItem[]) : []
      const rawCourseId =
        typeof body.courseId === 'string' && body.courseId.trim() ? body.courseId.trim() : null
      const rawLessonId =
        typeof body.lessonId === 'string' && body.lessonId.trim() ? body.lessonId.trim() : null

      if (message.length < 1 || message.length > 2000) {
        return jsonResponse({ error: '提问内容不能为空且长度不能超过 2000 个字符。' }, 400)
      }
      if (rawCourseId && !isValidUuid(rawCourseId)) {
        return jsonResponse({ error: '请求参数无效：courseId 格式不正确。' }, 400)
      }
      if (rawLessonId && !isValidUuid(rawLessonId)) {
        return jsonResponse({ error: '请求参数无效：lessonId 格式不正确。' }, 400)
      }

      const { reply, model, totalTokens } = await handleTutorChat(userClient, {
        message,
        history,
        courseId: rawCourseId,
        lessonId: rawLessonId,
      })

      await recordAiUsage(userClient, user.id, 'chat', model, totalTokens)

      return jsonResponse({
        success: true,
        data: { reply },
        usage: { model, total_tokens: totalTokens },
      })
    }

    // 5. 分发 generate_quiz 任务
    if (action === 'generate_quiz') {
      const lessonId =
        typeof body.lessonId === 'string' && body.lessonId.trim() ? body.lessonId.trim() : ''

      if (!lessonId || !isValidUuid(lessonId)) {
        return jsonResponse({ error: '请求参数无效：缺少合法的 lessonId。' }, 400)
      }

      const { quiz, courseId, model, totalTokens } = await handleGenerateQuiz(userClient, lessonId)

      await recordAiUsage(userClient, user.id, 'generate_quiz', model, totalTokens)

      return jsonResponse({
        success: true,
        data: {
          ...quiz,
          course_id: courseId,
          lesson_id: lessonId,
        },
        usage: { model, total_tokens: totalTokens },
      })
    }

    // 6. 分发 learning_summary 任务
    if (action === 'learning_summary') {
      const { summaryMd, model, totalTokens } = await handleLearningSummary(userClient)

      await recordAiUsage(userClient, user.id, 'learning_summary', model, totalTokens)

      return jsonResponse({
        success: true,
        data: { summary_md: summaryMd },
        usage: { model, total_tokens: totalTokens },
      })
    }

    return jsonResponse({ error: `不支持的 action 类型：${action}` }, 400)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI 服务处理异常，请稍后重试。'
    console.error('ai-service unhandled error:', message)
    return jsonResponse({ error: message }, 500)
  }
})
