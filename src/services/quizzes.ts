import { requireSupabase } from '@/lib/supabase'
import type { GeneratedQuizDraft } from '@/services/ai'
import type { Course, Lesson, Quiz, QuizAttempt, QuizQuestion } from '@/types/models'

/** 测验中心卡片摘要 */
export interface QuizCardSummary extends Quiz {
  courseTitle: string
  lessonTitle: string
  questionCount: number
  latestScore: number | null
  bestScore: number | null
  attemptCount: number
  lastAttemptAt: string | null
}

/** 错题本记录项（从真实 quiz_attempts 中汇总） */
export interface MistakeRecordItem {
  key: string
  quizId: string
  quizTitle: string
  courseTitle: string
  lessonId: string
  lessonTitle: string
  questionId: string
  questionText: string
  userAnswer: string
  correctAnswer: string
  explanation: string
  attemptedAt: string
}

export interface QuizzesOverviewData {
  quizCards: QuizCardSummary[]
  mistakes: MistakeRecordItem[]
  averageScore: number | null
  totalAttempts: number
}

export interface QuizDetailData {
  quiz: Quiz
  course: Course | null
  lesson: Lesson | null
  questions: QuizQuestion[]
  attempts: QuizAttempt[]
}

export interface SubmitQuizResult {
  attempt: QuizAttempt
  correctCount: number
  wrongCount: number
  totalQuestions: number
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
 * 将 AI 生成的测验与 5 道题目保存到 PostgreSQL（quizzes + quiz_questions）
 * 若写入题目失败，自动回滚删除主测验记录
 */
export async function createQuizWithQuestions(draft: GeneratedQuizDraft): Promise<Quiz> {
  const client = requireSupabase()
  const userId = await getCurrentUserId()

  const { data: createdQuiz, error: quizError } = await client
    .from('quizzes')
    .insert({
      user_id: userId,
      course_id: draft.course_id,
      lesson_id: draft.lesson_id,
      title: draft.title.trim(),
    })
    .select('id, user_id, course_id, lesson_id, title, created_at')
    .single<Quiz>()

  if (quizError || !createdQuiz) {
    throw new Error(`保存测验失败：${quizError?.message ?? '未知错误'}`)
  }

  const questionRows = draft.questions.map((q, index) => ({
    quiz_id: createdQuiz.id,
    question_type: q.question_type,
    question_text: q.question_text.trim(),
    options: q.options,
    correct_answer: q.correct_answer.trim(),
    explanation: q.explanation.trim(),
    sort_order: index + 1,
  }))

  const { error: questionsError } = await client.from('quiz_questions').insert(questionRows)

  if (questionsError) {
    await client.from('quizzes').delete().eq('id', createdQuiz.id)
    throw new Error(`保存测验题目失败：${questionsError.message}`)
  }

  return createdQuiz
}

/** 查询某个章节已经生成过的测验列表 */
export async function fetchLessonQuizzes(lessonId: string): Promise<Quiz[]> {
  const client = requireSupabase()

  const { data, error } = await client
    .from('quizzes')
    .select('id, user_id, course_id, lesson_id, title, created_at')
    .eq('lesson_id', lessonId)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`加载章节测验列表失败：${error.message}`)
  }

  return (data ?? []) as Quiz[]
}

/**
 * 查询当前用户全部测验、答题统计与错题本汇总（全部来自真实 PostgreSQL 数据）
 */
export async function fetchQuizzesOverview(): Promise<QuizzesOverviewData> {
  const client = requireSupabase()

  const [quizzesRes, questionsRes, attemptsRes, coursesRes, lessonsRes] = await Promise.all([
    client
      .from('quizzes')
      .select('id, user_id, course_id, lesson_id, title, created_at')
      .order('created_at', { ascending: false }),
    client
      .from('quiz_questions')
      .select('id, quiz_id, question_type, question_text, options, correct_answer, explanation, sort_order')
      .order('sort_order', { ascending: true }),
    client
      .from('quiz_attempts')
      .select('id, user_id, quiz_id, answers, score, total_questions, created_at')
      .order('created_at', { ascending: false }),
    client.from('courses').select('id, title'),
    client.from('lessons').select('id, title'),
  ])

  if (quizzesRes.error) throw new Error(`读取测验列表失败：${quizzesRes.error.message}`)
  if (questionsRes.error) throw new Error(`读取测验题目失败：${questionsRes.error.message}`)
  if (attemptsRes.error) throw new Error(`读取答题记录失败：${attemptsRes.error.message}`)
  if (coursesRes.error) throw new Error(`读取课程信息失败：${coursesRes.error.message}`)
  if (lessonsRes.error) throw new Error(`读取章节信息失败：${lessonsRes.error.message}`)

  const quizzes = (quizzesRes.data ?? []) as Quiz[]
  const questions = (questionsRes.data ?? []) as QuizQuestion[]
  const attempts = (attemptsRes.data ?? []) as QuizAttempt[]

  const courseTitleMap = new Map<string, string>(
    (coursesRes.data ?? []).map((c) => [c.id as string, c.title as string]),
  )
  const lessonTitleMap = new Map<string, string>(
    (lessonsRes.data ?? []).map((l) => [l.id as string, l.title as string]),
  )

  const questionsByQuiz = new Map<string, QuizQuestion[]>()
  for (const q of questions) {
    const list = questionsByQuiz.get(q.quiz_id) ?? []
    list.push(q)
    questionsByQuiz.set(q.quiz_id, list)
  }

  const attemptsByQuiz = new Map<string, QuizAttempt[]>()
  for (const a of attempts) {
    const list = attemptsByQuiz.get(a.quiz_id) ?? []
    list.push(a)
    attemptsByQuiz.set(a.quiz_id, list)
  }

  const quizCards: QuizCardSummary[] = quizzes.map((quiz) => {
    const qList = questionsByQuiz.get(quiz.id) ?? []
    const aList = attemptsByQuiz.get(quiz.id) ?? []
    const latest = aList[0] ?? null
    const bestScore = aList.length > 0 ? Math.max(...aList.map((item) => item.score)) : null

    return {
      ...quiz,
      courseTitle: courseTitleMap.get(quiz.course_id) ?? '关联课程',
      lessonTitle: lessonTitleMap.get(quiz.lesson_id) ?? '关联章节',
      questionCount: qList.length,
      latestScore: latest ? latest.score : null,
      bestScore,
      attemptCount: aList.length,
      lastAttemptAt: latest ? latest.created_at : null,
    }
  })

  // 错题本：基于每套测验最近一次作答记录汇总当前未掌握的错题（若重测已答对则自动移出错题本）
  const mistakes: MistakeRecordItem[] = []
  for (const quiz of quizzes) {
    const latestAttempt = (attemptsByQuiz.get(quiz.id) ?? [])[0]
    if (!latestAttempt) continue

    const qList = questionsByQuiz.get(quiz.id) ?? []
    const answerRecord = (latestAttempt.answers ?? {}) as Record<string, string>

    for (const q of qList) {
      const userAnswer = answerRecord[q.id]
      if (userAnswer && userAnswer !== q.correct_answer) {
        mistakes.push({
          key: `${latestAttempt.id}-${q.id}`,
          quizId: quiz.id,
          quizTitle: quiz.title,
          courseTitle: courseTitleMap.get(quiz.course_id) ?? '关联课程',
          lessonId: quiz.lesson_id,
          lessonTitle: lessonTitleMap.get(quiz.lesson_id) ?? '关联章节',
          questionId: q.id,
          questionText: q.question_text,
          userAnswer,
          correctAnswer: q.correct_answer,
          explanation: q.explanation,
          attemptedAt: latestAttempt.created_at,
        })
      }
    }
  }

  const averageScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, item) => sum + item.score, 0) / attempts.length)
      : null

  return {
    quizCards,
    mistakes,
    averageScore,
    totalAttempts: attempts.length,
  }
}

/** 查询单套测验详情（含 5 道题目与历史答题记录） */
export async function fetchQuizDetail(quizId: string): Promise<QuizDetailData | null> {
  const client = requireSupabase()

  const { data: quiz, error: quizError } = await client
    .from('quizzes')
    .select('id, user_id, course_id, lesson_id, title, created_at')
    .eq('id', quizId)
    .maybeSingle<Quiz>()

  if (quizError) {
    if (quizError.code === '22P02') return null
    throw new Error(`读取测验信息失败：${quizError.message}`)
  }

  if (!quiz) return null

  const [courseRes, lessonRes, questionsRes, attemptsRes] = await Promise.all([
    client
      .from('courses')
      .select('id, user_id, title, description, subject, level, status, created_at, updated_at')
      .eq('id', quiz.course_id)
      .maybeSingle<Course>(),
    client
      .from('lessons')
      .select('id, user_id, course_id, title, summary, content_md, sort_order, estimated_minutes, created_at')
      .eq('id', quiz.lesson_id)
      .maybeSingle<Lesson>(),
    client
      .from('quiz_questions')
      .select('id, quiz_id, question_type, question_text, options, correct_answer, explanation, sort_order')
      .eq('quiz_id', quiz.id)
      .order('sort_order', { ascending: true }),
    client
      .from('quiz_attempts')
      .select('id, user_id, quiz_id, answers, score, total_questions, created_at')
      .eq('quiz_id', quiz.id)
      .order('created_at', { ascending: false }),
  ])

  if (questionsRes.error) throw new Error(`读取测验题目失败：${questionsRes.error.message}`)
  if (attemptsRes.error) throw new Error(`读取历史成绩失败：${attemptsRes.error.message}`)

  return {
    quiz,
    course: courseRes.data ?? null,
    lesson: lessonRes.data ?? null,
    questions: (questionsRes.data ?? []) as QuizQuestion[],
    attempts: (attemptsRes.data ?? []) as QuizAttempt[],
  }
}

/**
 * 提交测验答卷：自动计算得分并真实写入 quiz_attempts 表
 */
export async function submitQuizAttempt(params: {
  quizId: string
  questions: QuizQuestion[]
  answers: Record<string, string>
}): Promise<SubmitQuizResult> {
  const client = requireSupabase()
  const userId = await getCurrentUserId()

  const totalQuestions = params.questions.length
  if (totalQuestions === 0) {
    throw new Error('该测验没有可用题目，无法提交。')
  }

  const correctCount = params.questions.filter(
    (q) => params.answers[q.id] === q.correct_answer,
  ).length
  const wrongCount = totalQuestions - correctCount
  const score = Math.round((correctCount / totalQuestions) * 100)

  const { data: attempt, error } = await client
    .from('quiz_attempts')
    .insert({
      user_id: userId,
      quiz_id: params.quizId,
      answers: params.answers,
      score,
      total_questions: totalQuestions,
    })
    .select('id, user_id, quiz_id, answers, score, total_questions, created_at')
    .single<QuizAttempt>()

  if (error || !attempt) {
    throw new Error(`保存答题记录失败：${error?.message ?? '未知错误'}`)
  }

  return {
    attempt,
    correctCount,
    wrongCount,
    totalQuestions,
  }
}

/** 删除测验（级联清理关联题目与答题记录） */
export async function deleteQuiz(quizId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('quizzes').delete().eq('id', quizId)
  if (error) {
    throw new Error(`删除测验失败：${error.message}`)
  }
}
