import { requireSupabase } from '@/lib/supabase'
import type {
  AiUsageLog,
  Course,
  Lesson,
  LessonProgress,
  Quiz,
  QuizAttempt,
  QuizQuestion,
} from '@/types/models'

export interface DailyStudyPoint {
  dateKey: string
  label: string
  weekdayLabel: string
  minutes: number
  completedCount: number
}

export interface RecentStudyItem {
  id: string
  lessonId: string
  lessonTitle: string
  courseTitle: string
  status: LessonProgress['status']
  minutes: number
  updatedAt: string
}

export interface RecentQuizItem {
  id: string
  quizId: string
  title: string
  score: number
  totalQuestions: number
  createdAt: string
}

export interface DashboardSummaryData {
  courseCount: number
  totalLessonCount: number
  completedLessonCount: number
  totalStudyMinutes: number
  averageQuizScore: number | null
  totalQuizAttempts: number
  recentStudyItems: RecentStudyItem[]
  weeklyActivity: DailyStudyPoint[]
  recentQuizResults: RecentQuizItem[]
}

export interface CourseCompletionItem {
  id: string
  title: string
  subject: string
  completed: number
  total: number
  rate: number
}

export interface CourseWrongStatItem {
  courseId: string
  courseTitle: string
  wrongCount: number
}

export interface QuizScorePoint {
  attemptId: string
  quizId: string
  label: string
  quizTitle: string
  score: number
  createdAt: string
}

export interface ActivityFeedItem {
  id: string
  type: 'lesson_completed' | 'quiz_submitted' | 'course_created'
  title: string
  subtitle: string
  to: string
  timestamp: string
}

export interface AnalyticsReportData {
  hasAnyData: boolean
  courseCount: number
  completedLessonCount: number
  totalStudyMinutes: number
  averageQuizScore: number | null
  trend7d: DailyStudyPoint[]
  trend30d: DailyStudyPoint[]
  quizScoreSeries: QuizScorePoint[]
  courseCompletions: CourseCompletionItem[]
  wrongStatsByCourse: CourseWrongStatItem[]
  recentActivities: ActivityFeedItem[]
  aiUsageLogs: AiUsageLog[]
  totalAiCalls: number
  totalAiTokens: number
}

/** 将 Date 对象转为本地时区的 YYYY-MM-DD 键，避免 UTC 偏移导致跨天误差 */
function toLocalDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/** 生成最近 N 天（含今天）的空日期桶，再叠加真实完成的章节时长 */
function buildDailyStudyTrend(
  days: number,
  progressRows: LessonProgress[],
  lessonMinutesMap: Map<string, number>,
): DailyStudyPoint[] {
  const buckets: DailyStudyPoint[] = []
  const bucketMap = new Map<string, DailyStudyPoint>()
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  for (let offset = days - 1; offset >= 0; offset--) {
    const d = new Date(today)
    d.setDate(today.getDate() - offset)
    const key = toLocalDateKey(d)
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const point: DailyStudyPoint = {
      dateKey: key,
      label: `${month}-${day}`,
      weekdayLabel: offset === 0 ? '今天' : WEEKDAY_NAMES[d.getDay()] ?? `${month}-${day}`,
      minutes: 0,
      completedCount: 0,
    }
    buckets.push(point)
    bucketMap.set(key, point)
  }

  for (const row of progressRows) {
    if (row.status !== 'completed') continue
    const timestamp = row.completed_at ?? row.updated_at
    const parsed = new Date(timestamp)
    if (Number.isNaN(parsed.getTime())) continue

    const target = bucketMap.get(toLocalDateKey(parsed))
    if (target) {
      target.minutes += lessonMinutesMap.get(row.lesson_id) ?? 15
      target.completedCount += 1
    }
  }

  return buckets
}

/**
 * 轻量查询当前用户的 AI 累计调用次数（供顶部工具栏展示）
 */
export async function fetchAiUsageCount(): Promise<number> {
  const client = requireSupabase()
  const { count, error } = await client
    .from('ai_usage_logs')
    .select('id', { count: 'exact', head: true })

  if (error) {
    return 0
  }
  return count ?? 0
}

/**
 * 加载学习首页 Dashboard 所需的全部真实统计数据
 */
export async function fetchDashboardData(): Promise<DashboardSummaryData> {
  const client = requireSupabase()

  const [coursesRes, lessonsRes, progressRes, quizzesRes, attemptsRes] = await Promise.all([
    client.from('courses').select('id, title'),
    client.from('lessons').select('id, course_id, title, estimated_minutes'),
    client
      .from('lesson_progress')
      .select('id, user_id, lesson_id, status, completed_at, updated_at')
      .order('updated_at', { ascending: false }),
    client.from('quizzes').select('id, title'),
    client
      .from('quiz_attempts')
      .select('id, user_id, quiz_id, answers, score, total_questions, created_at')
      .order('created_at', { ascending: false }),
  ])

  if (coursesRes.error) throw new Error(`读取课程统计失败：${coursesRes.error.message}`)
  if (lessonsRes.error) throw new Error(`读取章节统计失败：${lessonsRes.error.message}`)
  if (progressRes.error) throw new Error(`读取学习进度失败：${progressRes.error.message}`)
  if (quizzesRes.error) throw new Error(`读取测验列表失败：${quizzesRes.error.message}`)
  if (attemptsRes.error) throw new Error(`读取测验成绩失败：${attemptsRes.error.message}`)

  const courses = (coursesRes.data ?? []) as Array<Pick<Course, 'id' | 'title'>>
  const lessons = (lessonsRes.data ?? []) as Array<
    Pick<Lesson, 'id' | 'course_id' | 'title' | 'estimated_minutes'>
  >
  const progressRows = (progressRes.data ?? []) as LessonProgress[]
  const quizzes = (quizzesRes.data ?? []) as Array<Pick<Quiz, 'id' | 'title'>>
  const attempts = (attemptsRes.data ?? []) as QuizAttempt[]

  const courseMap = new Map(courses.map((c) => [c.id, c.title]))
  const lessonMap = new Map(lessons.map((l) => [l.id, l]))
  const lessonMinutesMap = new Map(lessons.map((l) => [l.id, Number(l.estimated_minutes ?? 15)]))
  const quizMap = new Map(quizzes.map((q) => [q.id, q.title]))

  const completedIds = new Set(
    progressRows.filter((p) => p.status === 'completed').map((p) => p.lesson_id),
  )

  const totalStudyMinutes = lessons
    .filter((l) => completedIds.has(l.id))
    .reduce((sum, l) => sum + Number(l.estimated_minutes ?? 0), 0)

  const averageQuizScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)
      : null

  const recentStudyItems: RecentStudyItem[] = progressRows
    .slice(0, 5)
    .map((progress) => {
      const lesson = lessonMap.get(progress.lesson_id)
      return {
        id: progress.id,
        lessonId: progress.lesson_id,
        lessonTitle: lesson?.title ?? '课程章节',
        courseTitle: lesson ? (courseMap.get(lesson.course_id) ?? '关联课程') : '关联课程',
        status: progress.status,
        minutes: lesson?.estimated_minutes ?? 15,
        updatedAt: progress.updated_at,
      }
    })

  const weeklyActivity = buildDailyStudyTrend(7, progressRows, lessonMinutesMap)

  const recentQuizResults: RecentQuizItem[] = attempts.slice(0, 4).map((attempt) => ({
    id: attempt.id,
    quizId: attempt.quiz_id,
    title: quizMap.get(attempt.quiz_id) ?? '章节测验',
    score: attempt.score,
    totalQuestions: attempt.total_questions,
    createdAt: attempt.created_at,
  }))

  return {
    courseCount: courses.length,
    totalLessonCount: lessons.length,
    completedLessonCount: completedIds.size,
    totalStudyMinutes,
    averageQuizScore,
    totalQuizAttempts: attempts.length,
    recentStudyItems,
    weeklyActivity,
    recentQuizResults,
  }
}

/**
 * 加载 Learning Analytics 学习分析页全部真实统计、图表序列、错题分布与 AI 使用日志
 */
export async function fetchAnalyticsData(): Promise<AnalyticsReportData> {
  const client = requireSupabase()

  const [
    coursesRes,
    lessonsRes,
    progressRes,
    quizzesRes,
    questionsRes,
    attemptsRes,
    usageRes,
  ] = await Promise.all([
    client
      .from('courses')
      .select('id, title, subject, created_at')
      .order('created_at', { ascending: false }),
    client.from('lessons').select('id, course_id, title, estimated_minutes'),
    client
      .from('lesson_progress')
      .select('id, user_id, lesson_id, status, completed_at, updated_at')
      .order('updated_at', { ascending: false }),
    client.from('quizzes').select('id, course_id, lesson_id, title'),
    client.from('quiz_questions').select('id, quiz_id, correct_answer'),
    client
      .from('quiz_attempts')
      .select('id, user_id, quiz_id, answers, score, total_questions, created_at')
      .order('created_at', { ascending: false }),
    client
      .from('ai_usage_logs')
      .select('id, user_id, action, model, total_tokens, created_at')
      .order('created_at', { ascending: false }),
  ])

  if (coursesRes.error) throw new Error(`读取课程数据失败：${coursesRes.error.message}`)
  if (lessonsRes.error) throw new Error(`读取章节数据失败：${lessonsRes.error.message}`)
  if (progressRes.error) throw new Error(`读取学习进度失败：${progressRes.error.message}`)
  if (quizzesRes.error) throw new Error(`读取测验数据失败：${quizzesRes.error.message}`)
  if (questionsRes.error) throw new Error(`读取题目数据失败：${questionsRes.error.message}`)
  if (attemptsRes.error) throw new Error(`读取测验成绩失败：${attemptsRes.error.message}`)
  if (usageRes.error) throw new Error(`读取 AI 使用记录失败：${usageRes.error.message}`)

  const courses = (coursesRes.data ?? []) as Array<Pick<Course, 'id' | 'title' | 'subject' | 'created_at'>>
  const lessons = (lessonsRes.data ?? []) as Array<
    Pick<Lesson, 'id' | 'course_id' | 'title' | 'estimated_minutes'>
  >
  const progressRows = (progressRes.data ?? []) as LessonProgress[]
  const quizzes = (quizzesRes.data ?? []) as Array<Pick<Quiz, 'id' | 'course_id' | 'lesson_id' | 'title'>>
  const questions = (questionsRes.data ?? []) as Array<
    Pick<QuizQuestion, 'id' | 'quiz_id' | 'correct_answer'>
  >
  const attempts = (attemptsRes.data ?? []) as QuizAttempt[]
  const aiUsageLogs = (usageRes.data ?? []) as AiUsageLog[]

  const courseMap = new Map(courses.map((c) => [c.id, c]))
  const lessonMap = new Map(lessons.map((l) => [l.id, l]))
  const lessonMinutesMap = new Map(lessons.map((l) => [l.id, Number(l.estimated_minutes ?? 15)]))
  const quizMap = new Map(quizzes.map((q) => [q.id, q]))

  const completedIds = new Set(
    progressRows.filter((p) => p.status === 'completed').map((p) => p.lesson_id),
  )

  const totalStudyMinutes = lessons
    .filter((l) => completedIds.has(l.id))
    .reduce((sum, l) => sum + Number(l.estimated_minutes ?? 0), 0)

  const averageQuizScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)
      : null

  // 1. 学习趋势（近 7 天 & 近 30 天）
  const trend7d = buildDailyStudyTrend(7, progressRows, lessonMinutesMap)
  const trend30d = buildDailyStudyTrend(30, progressRows, lessonMinutesMap)

  // 2. 测验得分变化（按时间正序取最近 12 次）
  const quizScoreSeries: QuizScorePoint[] = [...attempts]
    .reverse()
    .slice(-12)
    .map((att, index) => {
      const quizTitle = quizMap.get(att.quiz_id)?.title ?? `测验 #${index + 1}`
      const shortLabel = quizTitle.length > 8 ? `${quizTitle.slice(0, 8)}…` : quizTitle
      return {
        attemptId: att.id,
        quizId: att.quiz_id,
        label: shortLabel,
        quizTitle,
        score: att.score,
        createdAt: att.created_at,
      }
    })

  // 3. 课程完成率
  const courseCompletions: CourseCompletionItem[] = courses.map((course) => {
    const courseLessons = lessons.filter((l) => l.course_id === course.id)
    const completed = courseLessons.filter((l) => completedIds.has(l.id)).length
    const rate =
      courseLessons.length > 0 ? Math.round((completed / courseLessons.length) * 100) : 0
    return {
      id: course.id,
      title: course.title,
      subject: course.subject,
      completed,
      total: courseLessons.length,
      rate,
    }
  })

  // 4. 错题统计（按每套测验最新一次作答统计当前未掌握错题，与 Phase 5 错题本逻辑完全一致）
  const wrongStatsByCourse: CourseWrongStatItem[] = courses.map((course) => {
    const courseQuizzes = quizzes.filter((q) => q.course_id === course.id)
    let wrongCount = 0

    for (const quiz of courseQuizzes) {
      const latestAttempt = attempts.find((a) => a.quiz_id === quiz.id)
      if (!latestAttempt) continue

      const ansMap = (latestAttempt.answers ?? {}) as Record<string, string>
      const qList = questions.filter((q) => q.quiz_id === quiz.id)
      for (const q of qList) {
        const chosen = ansMap[q.id]
        if (chosen && chosen !== q.correct_answer) {
          wrongCount += 1
        }
      }
    }

    return {
      courseId: course.id,
      courseTitle: course.title,
      wrongCount,
    }
  })

  // 5. 最近学习活动时间线（合并完成章节、提交测验、创建课程）
  const activities: ActivityFeedItem[] = []

  for (const row of progressRows) {
    if (row.status !== 'completed') continue
    const lesson = lessonMap.get(row.lesson_id)
    if (!lesson) continue
    const courseTitle = courseMap.get(lesson.course_id)?.title ?? '课程'
    activities.push({
      id: `lesson-${row.id}`,
      type: 'lesson_completed',
      title: `完成了章节《${lesson.title}》`,
      subtitle: `${courseTitle} · 预计学习 ${lesson.estimated_minutes} 分钟`,
      to: `/app/lessons/${lesson.id}`,
      timestamp: row.completed_at ?? row.updated_at,
    })
  }

  for (const att of attempts.slice(0, 10)) {
    const quiz = quizMap.get(att.quiz_id)
    activities.push({
      id: `quiz-${att.id}`,
      type: 'quiz_submitted',
      title: `提交测验《${quiz?.title ?? '章节测验'}》`,
      subtitle: `本次得分 ${att.score} 分（共 ${att.total_questions} 题）`,
      to: `/app/quizzes/${att.quiz_id}`,
      timestamp: att.created_at,
    })
  }

  for (const course of courses.slice(0, 6)) {
    activities.push({
      id: `course-${course.id}`,
      type: 'course_created',
      title: `创建了课程《${course.title}》`,
      subtitle: `学科：${course.subject}`,
      to: `/app/courses/${course.id}`,
      timestamp: course.created_at,
    })
  }

  const recentActivities = activities
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 8)

  const totalAiTokens = aiUsageLogs.reduce(
    (sum, item) => sum + (typeof item.total_tokens === 'number' ? item.total_tokens : 0),
    0,
  )

  const hasAnyData =
    courses.length > 0 ||
    progressRows.length > 0 ||
    attempts.length > 0 ||
    aiUsageLogs.length > 0

  return {
    hasAnyData,
    courseCount: courses.length,
    completedLessonCount: completedIds.size,
    totalStudyMinutes,
    averageQuizScore,
    trend7d,
    trend30d,
    quizScoreSeries,
    courseCompletions,
    wrongStatsByCourse,
    recentActivities,
    aiUsageLogs: aiUsageLogs.slice(0, 20),
    totalAiCalls: aiUsageLogs.length,
    totalAiTokens,
  }
}
