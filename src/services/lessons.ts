import { requireSupabase } from '@/lib/supabase'
import type { Course, Lesson, LessonProgress, LessonProgressStatus } from '@/types/models'

export interface LessonLearnData {
  lesson: Lesson
  course: Course
  siblingLessons: Lesson[]
  progressMap: Record<string, LessonProgressStatus>
}

/** 获取当前已登录用户 ID */
async function getCurrentUserId(): Promise<string> {
  const client = requireSupabase()
  const { data, error } = await client.auth.getUser()
  if (error || !data.user) {
    throw new Error('登录状态已失效，请重新登录后再操作。')
  }
  return data.user.id
}

/**
 * 读取单个章节的学习详情，包括所属课程、同课程全部有序章节及各章学习状态
 */
export async function fetchLessonDetail(lessonId: string): Promise<LessonLearnData | null> {
  const client = requireSupabase()

  const { data: lesson, error: lessonError } = await client
    .from('lessons')
    .select('id, user_id, course_id, title, summary, content_md, sort_order, estimated_minutes, created_at')
    .eq('id', lessonId)
    .maybeSingle<Lesson>()

  if (lessonError) {
    if (lessonError.code === '22P02') return null
    throw new Error(`读取章节内容失败：${lessonError.message}`)
  }

  if (!lesson) return null

  const [courseRes, siblingsRes] = await Promise.all([
    client
      .from('courses')
      .select('id, user_id, title, description, subject, level, status, created_at, updated_at')
      .eq('id', lesson.course_id)
      .single<Course>(),
    client
      .from('lessons')
      .select('id, user_id, course_id, title, summary, content_md, sort_order, estimated_minutes, created_at')
      .eq('course_id', lesson.course_id)
      .order('sort_order', { ascending: true }),
  ])

  if (courseRes.error || !courseRes.data) {
    throw new Error(`读取所属课程失败：${courseRes.error?.message ?? '课程不存在'}`)
  }
  if (siblingsRes.error) {
    throw new Error(`读取课程目录失败：${siblingsRes.error.message}`)
  }

  const siblingLessons = (siblingsRes.data ?? []) as Lesson[]
  const siblingIds = siblingLessons.map((item) => item.id)
  const progressMap: Record<string, LessonProgressStatus> = {}

  if (siblingIds.length > 0) {
    const { data: progressRows, error: progressError } = await client
      .from('lesson_progress')
      .select('lesson_id, status')
      .in('lesson_id', siblingIds)

    if (progressError) {
      throw new Error(`读取学习进度失败：${progressError.message}`)
    }

    for (const row of progressRows ?? []) {
      progressMap[row.lesson_id as string] = row.status as LessonProgressStatus
    }
  }

  return {
    lesson,
    course: courseRes.data,
    siblingLessons,
    progressMap,
  }
}

/**
 * 新增或更新当前用户对某章节的学习进度（基于唯一约束 user_id + lesson_id 执行 upsert）
 */
export async function upsertLessonProgress(
  lessonId: string,
  status: LessonProgressStatus,
): Promise<LessonProgress> {
  const client = requireSupabase()
  const userId = await getCurrentUserId()

  const { data, error } = await client
    .from('lesson_progress')
    .upsert(
      {
        user_id: userId,
        lesson_id: lessonId,
        status,
        completed_at: status === 'completed' ? new Date().toISOString() : null,
      },
      {
        onConflict: 'user_id,lesson_id',
      },
    )
    .select('id, user_id, lesson_id, status, completed_at, updated_at')
    .single<LessonProgress>()

  if (error || !data) {
    throw new Error(`保存学习进度失败：${error?.message ?? '未知错误'}`)
  }

  return data
}
