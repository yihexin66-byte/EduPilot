import { requireSupabase } from '@/lib/supabase'
import type {
  Course,
  CourseLevel,
  CourseStatus,
  GeneratedCourseDraft,
  Lesson,
  LessonProgressStatus,
} from '@/types/models'

/** 带实时学习进度统计的课程摘要（用于我的课程列表页） */
export interface CourseWithProgress extends Course {
  totalLessons: number
  completedLessons: number
  totalMinutes: number
}

/** 带单章学习状态的章节对象（用于课程详情页） */
export interface LessonWithProgress extends Lesson {
  progressStatus: LessonProgressStatus
}

export interface CourseDetailData {
  course: Course
  lessons: LessonWithProgress[]
}

export interface UpdateCoursePayload {
  title?: string
  description?: string
  subject?: string
  level?: CourseLevel
  status?: CourseStatus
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
 * 查询当前用户的全部课程，并聚合统计每个课程的章节总数、已完成章节数与预计总时长
 * 所有查询自动受 Supabase RLS 保护，仅返回本人数据
 */
export async function fetchMyCoursesWithProgress(): Promise<CourseWithProgress[]> {
  const client = requireSupabase()

  const [coursesRes, lessonsRes, progressRes] = await Promise.all([
    client
      .from('courses')
      .select('id, user_id, title, description, subject, level, status, created_at, updated_at')
      .order('updated_at', { ascending: false }),
    client.from('lessons').select('id, course_id, estimated_minutes'),
    client.from('lesson_progress').select('lesson_id, status'),
  ])

  if (coursesRes.error) throw new Error(`读取课程列表失败：${coursesRes.error.message}`)
  if (lessonsRes.error) throw new Error(`读取章节信息失败：${lessonsRes.error.message}`)
  if (progressRes.error) throw new Error(`读取学习进度失败：${progressRes.error.message}`)

  const completedLessonIds = new Set(
    (progressRes.data ?? [])
      .filter((row) => row.status === 'completed')
      .map((row) => row.lesson_id as string),
  )

  const lessonsByCourse = new Map<
    string,
    Array<{ id: string; estimated_minutes: number }>
  >()
  for (const lesson of lessonsRes.data ?? []) {
    const cid = lesson.course_id as string
    const list = lessonsByCourse.get(cid) ?? []
    list.push({
      id: lesson.id as string,
      estimated_minutes: Number(lesson.estimated_minutes ?? 15),
    })
    lessonsByCourse.set(cid, list)
  }

  return ((coursesRes.data ?? []) as Course[]).map((course) => {
    const lessons = lessonsByCourse.get(course.id) ?? []
    const completedLessons = lessons.filter((l) => completedLessonIds.has(l.id)).length
    const totalMinutes = lessons.reduce((sum, l) => sum + l.estimated_minutes, 0)

    return {
      ...course,
      totalLessons: lessons.length,
      completedLessons,
      totalMinutes,
    }
  })
}

/**
 * 查询单门课程详情及其按 sort_order 升序排列的章节与学习进度
 */
export async function fetchCourseDetail(courseId: string): Promise<CourseDetailData | null> {
  const client = requireSupabase()

  const { data: courseData, error: courseError } = await client
    .from('courses')
    .select('id, user_id, title, description, subject, level, status, created_at, updated_at')
    .eq('id', courseId)
    .maybeSingle<Course>()

  if (courseError) {
    // 非法 UUID 格式时视为未找到，避免暴露底层语法报错
    if (courseError.code === '22P02') return null
    throw new Error(`读取课程详情失败：${courseError.message}`)
  }

  if (!courseData) return null

  const { data: lessonsData, error: lessonsError } = await client
    .from('lessons')
    .select('id, user_id, course_id, title, summary, content_md, sort_order, estimated_minutes, created_at')
    .eq('course_id', courseId)
    .order('sort_order', { ascending: true })

  if (lessonsError) {
    throw new Error(`读取课程章节失败：${lessonsError.message}`)
  }

  const lessons = (lessonsData ?? []) as Lesson[]
  const lessonIds = lessons.map((l) => l.id)
  const progressMap = new Map<string, LessonProgressStatus>()

  if (lessonIds.length > 0) {
    const { data: progressData, error: progressError } = await client
      .from('lesson_progress')
      .select('lesson_id, status')
      .in('lesson_id', lessonIds)

    if (progressError) {
      throw new Error(`读取章节进度失败：${progressError.message}`)
    }

    for (const row of progressData ?? []) {
      progressMap.set(row.lesson_id as string, row.status as LessonProgressStatus)
    }
  }

  return {
    course: courseData,
    lessons: lessons.map((lesson) => ({
      ...lesson,
      progressStatus: progressMap.get(lesson.id) ?? 'not_started',
    })),
  }
}

/**
 * 将 AI 生成（或手动确认）的课程草稿与章节批量保存到 PostgreSQL
 * 若章节写入失败，自动回滚清理已插入的课程主记录，防止产生孤立空课程
 */
export async function createCourseWithLessons(draft: GeneratedCourseDraft): Promise<Course> {
  const client = requireSupabase()
  const userId = await getCurrentUserId()

  // 1. 写入课程主表 courses
  const { data: createdCourse, error: courseError } = await client
    .from('courses')
    .insert({
      user_id: userId,
      title: draft.title.trim(),
      description: draft.description.trim(),
      subject: draft.subject.trim(),
      level: draft.level,
      status: 'active',
    })
    .select('id, user_id, title, description, subject, level, status, created_at, updated_at')
    .single<Course>()

  if (courseError || !createdCourse) {
    throw new Error(`保存课程失败：${courseError?.message ?? '未知错误'}`)
  }

  // 2. 批量写入课程章节表 lessons（按顺序设置 sort_order = 1..N）
  const lessonRows = draft.lessons.map((lesson, index) => ({
    user_id: userId,
    course_id: createdCourse.id,
    title: lesson.title.trim(),
    summary: lesson.summary.trim(),
    content_md: lesson.content_md.trim(),
    sort_order: index + 1,
    estimated_minutes: Math.max(1, Math.round(lesson.estimated_minutes || 20)),
  }))

  const { error: lessonsError } = await client.from('lessons').insert(lessonRows)

  if (lessonsError) {
    // 回滚清理刚刚插入的课程，保持数据整洁
    await client.from('courses').delete().eq('id', createdCourse.id)
    throw new Error(`保存课程章节失败：${lessonsError.message}`)
  }

  return createdCourse
}

/** 更新课程信息（标题、简介、学科、水平、状态） */
export async function updateCourse(
  courseId: string,
  payload: UpdateCoursePayload,
): Promise<Course> {
  const client = requireSupabase()

  const updates: Record<string, unknown> = {}
  if (payload.title !== undefined) updates.title = payload.title.trim()
  if (payload.description !== undefined) updates.description = payload.description.trim()
  if (payload.subject !== undefined) updates.subject = payload.subject.trim()
  if (payload.level !== undefined) updates.level = payload.level
  if (payload.status !== undefined) updates.status = payload.status

  const { data, error } = await client
    .from('courses')
    .update(updates)
    .eq('id', courseId)
    .select('id, user_id, title, description, subject, level, status, created_at, updated_at')
    .single<Course>()

  if (error || !data) {
    throw new Error(`更新课程失败：${error?.message ?? '未知错误'}`)
  }

  return data
}

/** 删除课程（外键已配置 ON DELETE CASCADE，将自动级联清理关联章节与测验） */
export async function deleteCourse(courseId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('courses').delete().eq('id', courseId)
  if (error) {
    throw new Error(`删除课程失败：${error.message}`)
  }
}
