import type {
  CourseLevel,
  GeneratedCourseDraft,
  GeneratedLessonDraft,
  QuizQuestionType,
} from '../types/models.ts'

export interface GeneratedQuizQuestionDraft {
  question_type: QuizQuestionType
  question_text: string
  options: string[]
  correct_answer: string
  explanation: string
}

export interface GeneratedQuizDraft {
  title: string
  course_id: string
  lesson_id: string
  questions: GeneratedQuizQuestionDraft[]
}

/**
 * 安全计算百分比（0 ~ 100），彻底杜绝除零（NaN / Infinity）与数值越界
 */
export function calcSafePercentage(completed: number, total: number): number {
  if (!Number.isFinite(completed) || !Number.isFinite(total) || total <= 0) {
    return 0
  }
  const clamped = Math.max(0, Math.min(completed, total))
  return Math.round((clamped / total) * 100)
}

/**
 * 校验登录后的站内回跳路径，防止开放重定向（如 //evil.com 或 javascript:）
 */
export function sanitizeSafeRedirect(redirect: unknown): string {
  if (typeof redirect !== 'string') return '/app/dashboard'
  const trimmed = redirect.trim()
  if (trimmed.startsWith('/app') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return trimmed
  }
  return '/app/dashboard'
}

/**
 * 校验头像 URL 是否为合法的 http/https 链接（留空视为合法，回退默认首字头像）
 */
export function isValidOptionalHttpUrl(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return true
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

/**
 * 前端二次校验 AI 返回的结构化课程 JSON
 * 防护边界：空对象、缺失字段、非法 level、章节数越界（非 4~6 章）、负数/NaN 时长
 */
export function validateCourseDraftOnClient(raw: unknown): GeneratedCourseDraft {
  if (!raw || typeof raw !== 'object') {
    throw new Error('返回的课程结构异常：数据不是有效对象。')
  }

  const obj = raw as Record<string, unknown>
  const title = typeof obj.title === 'string' ? obj.title.trim() : ''
  const description = typeof obj.description === 'string' ? obj.description.trim() : ''
  const subject = typeof obj.subject === 'string' ? obj.subject.trim() : ''
  const level = obj.level as CourseLevel
  const validLevels: CourseLevel[] = ['beginner', 'intermediate', 'advanced']

  if (!title || !description || !subject || !validLevels.includes(level)) {
    throw new Error('返回的课程基础字段（title / description / subject / level）不完整。')
  }

  if (!Array.isArray(obj.lessons) || obj.lessons.length < 4 || obj.lessons.length > 6) {
    throw new Error('返回的课程章节数必须为 4 至 6 章，请重新生成。')
  }

  const lessons: GeneratedLessonDraft[] = obj.lessons.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`第 ${idx + 1} 章结构无效。`)
    }
    const row = item as Record<string, unknown>
    const lessonTitle = typeof row.title === 'string' ? row.title.trim() : ''
    const summary = typeof row.summary === 'string' ? row.summary.trim() : ''
    const contentMd = typeof row.content_md === 'string' ? row.content_md.trim() : ''
    const estimatedMinutes = Number(row.estimated_minutes)

    if (!lessonTitle || !summary || !contentMd) {
      throw new Error(`第 ${idx + 1} 章缺少标题、摘要或教学内容。`)
    }

    return {
      title: lessonTitle,
      summary,
      content_md: contentMd,
      estimated_minutes:
        Number.isFinite(estimatedMinutes) && estimatedMinutes >= 5 && estimatedMinutes <= 180
          ? Math.round(estimatedMinutes)
          : 20,
    }
  })

  return {
    title,
    description,
    subject,
    level,
    lessons,
  }
}

/**
 * 前端二次校验 AI 返回的 5 道测验题目结构
 * 防护边界：非 5 题、题型非法、选项不足或重复、正确答案不在选项列表中、解析为空
 */
export function validateQuizDraftOnClient(raw: unknown): GeneratedQuizDraft {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI 返回的测验数据格式无效。')
  }
  const obj = raw as Record<string, unknown>
  const title = typeof obj.title === 'string' ? obj.title.trim() : ''
  const courseId = typeof obj.course_id === 'string' ? obj.course_id.trim() : ''
  const lessonId = typeof obj.lesson_id === 'string' ? obj.lesson_id.trim() : ''

  if (!title || !courseId || !lessonId) {
    throw new Error('返回的测验基础信息不完整。')
  }

  if (!Array.isArray(obj.questions) || obj.questions.length !== 5) {
    throw new Error('返回的测验题目数量必须为 5 道，请重新生成。')
  }

  const questions: GeneratedQuizQuestionDraft[] = obj.questions.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`第 ${idx + 1} 题格式异常。`)
    }
    const row = item as Record<string, unknown>
    const qType = row.question_type as QuizQuestionType
    const qText = typeof row.question_text === 'string' ? row.question_text.trim() : ''
    // 去重并清洗空白选项
    const options = Array.isArray(row.options)
      ? Array.from(new Set(row.options.map((o) => String(o ?? '').trim()).filter(Boolean)))
      : []
    const correctAnswer =
      typeof row.correct_answer === 'string' ? row.correct_answer.trim() : ''
    const explanation = typeof row.explanation === 'string' ? row.explanation.trim() : ''

    if (
      (qType !== 'single_choice' && qType !== 'true_false') ||
      !qText ||
      options.length < 2 ||
      !options.includes(correctAnswer) ||
      !explanation
    ) {
      throw new Error(`第 ${idx + 1} 题内容或答案解析校验未通过，请重新生成。`)
    }

    return {
      question_type: qType,
      question_text: qText,
      options,
      correct_answer: correctAnswer,
      explanation,
    }
  })

  return {
    title,
    course_id: courseId,
    lesson_id: lessonId,
    questions,
  }
}
