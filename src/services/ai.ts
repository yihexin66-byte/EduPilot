import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js'
import { requireSupabase } from '@/lib/supabase'
import type { CourseLevel, GeneratedCourseDraft } from '@/types/models'
import {
  validateCourseDraftOnClient,
  validateQuizDraftOnClient,
  type GeneratedQuizDraft,
  type GeneratedQuizQuestionDraft,
} from '@/utils/validators'

export type { GeneratedQuizDraft, GeneratedQuizQuestionDraft }

export interface GenerateCoursePayload {
  topic: string
  subject: string
  level: CourseLevel
  goal: string
  lessonCount: number
}

export interface GenerateCourseResponse {
  draft: GeneratedCourseDraft
  usage?: {
    model: string
    total_tokens: number | null
  }
}

export interface TutorChatMessageInput {
  role: 'user' | 'assistant'
  content: string
}

export interface SendTutorChatPayload {
  message: string
  history: TutorChatMessageInput[]
  courseId?: string | null
  lessonId?: string | null
}

export interface SendTutorChatResponse {
  reply: string
  usage?: {
    model: string
    total_tokens: number | null
  }
}

export interface GenerateQuizResponse {
  draft: GeneratedQuizDraft
  usage?: {
    model: string
    total_tokens: number | null
  }
}

export interface LearningSummaryResponse {
  summaryMd: string
  usage?: {
    model: string
    total_tokens: number | null
  }
}

/**
 * 统一解析 Supabase Edge Function 调用错误，给出直观可操作的中文提示
 */
async function extractFunctionError(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const payload = (await error.context.json()) as { error?: string; message?: string }
      if (payload?.error) return payload.error
      if (payload?.message) return payload.message
    } catch {
      // 忽略 JSON 解析失败，回退至状态码说明
    }
    const status = error.context?.status
    if (status === 404) {
      return '未找到 Edge Function "ai-service"。请先按 docs/ai-edge-function-setup.md 部署 ai-service 函数。'
    }
    if (status === 401) {
      return '登录身份验证未通过，请重新登录，或确认 ai-service 已按部署文档配置 JWT 校验。'
    }
    if (status === 504) {
      return 'AI 服务响应超时，请稍后重试。'
    }
    return `AI 服务返回异常（HTTP ${status ?? '未知'}），请稍后重试。`
  }

  if (error instanceof FunctionsRelayError) {
    return 'Supabase Edge Function 网关转发失败，请确认 ai-service 已成功部署且网络畅通。'
  }

  if (error instanceof FunctionsFetchError) {
    return '无法连接到 Supabase Edge Function，请检查网络连接或确认 ai-service 已部署。'
  }

  return error instanceof Error ? error.message : 'AI 服务调用失败，请稍后重试。'
}

/** 1. 生成结构化课程（action: "generate_course"） */
export async function generateCourseWithAI(
  payload: GenerateCoursePayload,
): Promise<GenerateCourseResponse> {
  const client = requireSupabase()

  const { data, error } = await client.functions.invoke('ai-service', {
    body: {
      action: 'generate_course',
      topic: payload.topic.trim(),
      subject: payload.subject.trim(),
      level: payload.level,
      goal: payload.goal.trim(),
      lessonCount: payload.lessonCount,
    },
  })

  if (error) throw new Error(await extractFunctionError(error))
  if (!data || data.error) {
    throw new Error(data?.error || 'AI 服务未返回有效的课程数据，请重试。')
  }

  return {
    draft: validateCourseDraftOnClient(data.data),
    usage: data.usage,
  }
}

/** 2. AI 智能助教对话（action: "chat"） */
export async function sendTutorChatWithAI(
  payload: SendTutorChatPayload,
): Promise<SendTutorChatResponse> {
  const client = requireSupabase()

  const { data, error } = await client.functions.invoke('ai-service', {
    body: {
      action: 'chat',
      message: payload.message.trim(),
      history: payload.history,
      courseId: payload.courseId || null,
      lessonId: payload.lessonId || null,
    },
  })

  if (error) throw new Error(await extractFunctionError(error))

  const reply = typeof data?.data?.reply === 'string' ? data.data.reply.trim() : ''
  if (!reply || data?.error) {
    throw new Error(data?.error || 'AI 助教未返回有效回复，请重试。')
  }

  return { reply, usage: data.usage }
}

/** 3. 根据章节内容生成 5 道测验题（action: "generate_quiz"） */
export async function generateQuizWithAI(lessonId: string): Promise<GenerateQuizResponse> {
  const client = requireSupabase()

  const { data, error } = await client.functions.invoke('ai-service', {
    body: {
      action: 'generate_quiz',
      lessonId,
    },
  })

  if (error) throw new Error(await extractFunctionError(error))
  if (!data || data.error) {
    throw new Error(data?.error || 'AI 未能生成有效测验，请重试。')
  }

  return {
    draft: validateQuizDraftOnClient(data.data),
    usage: data.usage,
  }
}

/** 4. 生成基于真实学习数据的阶段性总结（action: "learning_summary"） */
export async function generateLearningSummaryWithAI(): Promise<LearningSummaryResponse> {
  const client = requireSupabase()

  const { data, error } = await client.functions.invoke('ai-service', {
    body: {
      action: 'learning_summary',
    },
  })

  if (error) throw new Error(await extractFunctionError(error))

  const summaryMd =
    typeof data?.data?.summary_md === 'string' ? data.data.summary_md.trim() : ''
  if (!summaryMd || data?.error) {
    throw new Error(data?.error || 'AI 未能生成学习总结，请稍后重试。')
  }

  return { summaryMd, usage: data.usage }
}
