/**
 * EduPilot 核心数据模型定义
 * 所有字段名称与数据库设计（PostgreSQL 10 张表）严格保持一致，
 * 便于 Phase 2-6 无缝切换为真实 Supabase 查询数据。
 */

export type CourseLevel = 'beginner' | 'intermediate' | 'advanced'
export type CourseStatus = 'draft' | 'active' | 'completed'
export type LessonProgressStatus = 'not_started' | 'in_progress' | 'completed'
export type MessageRole = 'user' | 'assistant'
export type QuizQuestionType = 'single_choice' | 'true_false'
export type AiActionType = 'generate_course' | 'chat' | 'generate_quiz' | 'learning_summary'

/** 1. 用户资料表 profiles */
export interface Profile {
  id: string
  display_name: string
  avatar_url: string | null
  created_at: string
  updated_at: string
}

/** 2. 课程表 courses */
export interface Course {
  id: string
  user_id: string
  title: string
  description: string
  subject: string
  level: CourseLevel
  status: CourseStatus
  created_at: string
  updated_at: string
}

/** 3. 课程章节表 lessons */
export interface Lesson {
  id: string
  user_id: string
  course_id: string
  title: string
  summary: string
  content_md: string
  sort_order: number
  estimated_minutes: number
  created_at: string
}

/** 4. 章节学习记录表 lesson_progress */
export interface LessonProgress {
  id: string
  user_id: string
  lesson_id: string
  status: LessonProgressStatus
  completed_at: string | null
  updated_at: string
}

/** 5. AI 对话会话表 conversations */
export interface Conversation {
  id: string
  user_id: string
  course_id: string | null
  title: string
  created_at: string
}

/** 6. AI 对话消息表 messages */
export interface Message {
  id: string
  conversation_id: string
  user_id: string
  role: MessageRole
  content: string
  created_at: string
}

/** 7. 测验表 quizzes */
export interface Quiz {
  id: string
  user_id: string
  course_id: string
  lesson_id: string
  title: string
  created_at: string
}

/** 8. 测验题目表 quiz_questions */
export interface QuizQuestion {
  id: string
  quiz_id: string
  question_type: QuizQuestionType
  question_text: string
  options: string[]
  correct_answer: string
  explanation: string
  sort_order: number
}

/** 9. 答题记录表 quiz_attempts */
export interface QuizAttempt {
  id: string
  user_id: string
  quiz_id: string
  answers: Record<string, string>
  score: number
  total_questions: number
  created_at: string
}

/** 10. AI 使用记录表 ai_usage_logs */
export interface AiUsageLog {
  id: string
  user_id: string
  action: AiActionType
  model: string
  total_tokens: number | null
  created_at: string
}

/** AI 课程生成返回的结构化 JSON 格式（模块 2 规范） */
export interface GeneratedLessonDraft {
  title: string
  summary: string
  content_md: string
  estimated_minutes: number
}

export interface GeneratedCourseDraft {
  title: string
  description: string
  subject: string
  level: CourseLevel
  lessons: GeneratedLessonDraft[]
}

/** 辅助中文标签映射 */
export const LEVEL_LABELS: Record<CourseLevel, string> = {
  beginner: '初学者',
  intermediate: '进阶提升',
  advanced: '深入实战',
}

export const COURSE_STATUS_LABELS: Record<CourseStatus, string> = {
  draft: '草稿',
  active: '学习中',
  completed: '已完成',
}

export const LESSON_STATUS_LABELS: Record<LessonProgressStatus, string> = {
  not_started: '未开始',
  in_progress: '学习中',
  completed: '已完成',
}
