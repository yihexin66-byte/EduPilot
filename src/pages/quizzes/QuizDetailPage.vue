<script setup lang="ts">
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  History,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import StateEmpty from '@/components/common/StateEmpty.vue'
import StateError from '@/components/common/StateError.vue'
import StateLoading from '@/components/common/StateLoading.vue'
import { fetchQuizDetail, submitQuizAttempt } from '@/services/quizzes'
import { useToastStore } from '@/stores/toast'
import type { Course, Lesson, Quiz, QuizAttempt, QuizQuestion } from '@/types/models'
import { formatShortDateTime } from '@/utils/format'

const route = useRoute()
const toast = useToastStore()

const currentQuiz = ref<Quiz | null>(null)
const currentCourse = ref<Course | null>(null)
const currentLesson = ref<Lesson | null>(null)
const questions = ref<QuizQuestion[]>([])
const attempts = ref<QuizAttempt[]>([])

const loading = ref(true)
const loadError = ref('')
const submitting = ref(false)

/** 用户作答映射：questionId -> 选中的选项原文 */
const selectedAnswers = ref<Record<string, string>>({})
const submitted = ref(false)
const latestResult = ref<{ score: number; correctCount: number; wrongCount: number } | null>(null)

/** 递增请求序号：防止快速切换不同测验时旧请求覆盖当前题目 */
let loadSeq = 0

async function loadQuiz() {
  const quizId = String(route.params.id ?? '')
  if (!quizId) return

  const currentSeq = ++loadSeq
  loading.value = true
  loadError.value = ''
  selectedAnswers.value = {}
  submitted.value = false
  latestResult.value = null

  try {
    const data = await fetchQuizDetail(quizId)
    if (currentSeq !== loadSeq) return
    if (!data) {
      currentQuiz.value = null
      questions.value = []
      attempts.value = []
      return
    }

    currentQuiz.value = data.quiz
    currentCourse.value = data.course
    currentLesson.value = data.lesson
    questions.value = data.questions
    attempts.value = data.attempts
  } catch (err) {
    if (currentSeq !== loadSeq) return
    loadError.value = err instanceof Error ? err.message : '加载测验内容失败，请重试。'
  } finally {
    if (currentSeq === loadSeq) {
      loading.value = false
    }
  }
}

watch(
  () => route.params.id,
  () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    void loadQuiz()
  },
  { immediate: true },
)

const answeredCount = computed(() => Object.keys(selectedAnswers.value).length)

const progressPercent = computed(() => {
  if (questions.value.length === 0) return 0
  return Math.round((answeredCount.value / questions.value.length) * 100)
})

function selectOption(questionId: string, option: string) {
  if (submitted.value || submitting.value) return
  selectedAnswers.value[questionId] = option
}

/** 提交测验：自动计算得分、展示答案与解析，并将结果真实保存到 quiz_attempts 表 */
async function handleSubmitQuiz() {
  if (!currentQuiz.value || submitting.value) return

  if (answeredCount.value < questions.value.length) {
    toast.warning(
      `还有 ${questions.value.length - answeredCount.value} 道题未作答，请全部完成后提交。`,
    )
    return
  }

  submitting.value = true
  try {
    const result = await submitQuizAttempt({
      quizId: currentQuiz.value.id,
      questions: questions.value,
      answers: { ...selectedAnswers.value },
    })

    attempts.value.unshift(result.attempt)
    latestResult.value = {
      score: result.attempt.score,
      correctCount: result.correctCount,
      wrongCount: result.wrongCount,
    }
    submitted.value = true
    window.scrollTo({ top: 0, behavior: 'smooth' })
    toast.success(`测验已提交并保存！本次得分 ${result.attempt.score} 分`)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '提交测验失败，请重试。')
  } finally {
    submitting.value = false
  }
}

/** 查看历史作答记录（将历史答案还原到界面，进入解析回顾模式） */
function viewHistoricalAttempt(attempt: QuizAttempt) {
  selectedAnswers.value = { ...(attempt.answers ?? {}) }
  const correctCount = questions.value.filter(
    (q) => selectedAnswers.value[q.id] === q.correct_answer,
  ).length
  latestResult.value = {
    score: attempt.score,
    correctCount,
    wrongCount: questions.value.length - correctCount,
  }
  submitted.value = true
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function handleRetry() {
  selectedAnswers.value = {}
  submitted.value = false
  latestResult.value = null
  window.scrollTo({ top: 0, behavior: 'smooth' })
  toast.info('已重置答卷，你可以重新开始自测')
}
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <!-- 顶部导航 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <RouterLink
        to="/app/quizzes"
        class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-indigo-600"
      >
        <ArrowLeft class="h-3.5 w-3.5" />
        <span>返回测验中心</span>
      </RouterLink>

      <span v-if="currentQuiz && questions.length > 0" class="text-xs font-medium text-slate-500">
        已作答 {{ answeredCount }} / {{ questions.length }} 题
      </span>
    </div>

    <!-- 1. 加载状态 -->
    <StateLoading
      v-if="loading"
      label="正在加载测验题目..."
      hint="正在从数据库读取题目、选项与历史成绩"
    />

    <!-- 2. 错误状态 -->
    <StateError
      v-else-if="loadError"
      title="读取测验失败"
      :message="loadError"
      retry-label="重新加载"
      @retry="loadQuiz"
    />

    <!-- 3. 测验不存在 -->
    <StateEmpty
      v-else-if="!currentQuiz || questions.length === 0"
      title="未找到该测验"
      description="该测验可能已被删除，或不属于当前登录账号。"
      :icon="ClipboardCheck"
    >
      <RouterLink to="/app/quizzes" class="ep-btn-primary">返回测验中心</RouterLink>
    </StateEmpty>

    <!-- 4. 真实测验答题与解析界面 -->
    <template v-else>
      <!-- 测验标题卡片 -->
      <section class="ep-card p-5 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <RouterLink
              v-if="currentCourse"
              :to="`/app/courses/${currentCourse.id}`"
              class="rounded-md bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-700 hover:bg-indigo-100"
            >
              {{ currentCourse.title }}
            </RouterLink>
            <RouterLink
              v-if="currentLesson"
              :to="`/app/lessons/${currentLesson.id}`"
              class="inline-flex items-center gap-1 hover:text-indigo-600"
            >
              <BookOpen class="h-3.5 w-3.5" />
              <span>{{ currentLesson.title }}</span>
            </RouterLink>
          </div>

          <button
            v-if="!submitted && attempts.length > 0"
            type="button"
            class="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            @click="viewHistoricalAttempt(attempts[0]!)"
          >
            <History class="h-3.5 w-3.5" />
            <span>查看上次得分（{{ attempts[0]!.score }} 分）</span>
          </button>
        </div>

        <h2 class="mt-2.5 text-xl font-semibold text-slate-900">{{ currentQuiz.title }}</h2>
        <p class="mt-1 text-xs text-slate-500">
          单人自测练习（共 {{ questions.length }} 题，含单选与判断题），提交后即时评分、保存记录并展示逐题解析。
        </p>

        <div class="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            class="h-full rounded-full bg-indigo-600 transition-all duration-300"
            :style="{ width: `${progressPercent}%` }"
          />
        </div>
      </section>

      <!-- 提交后的得分汇总横幅 -->
      <section v-if="submitted && latestResult" class="ep-card border-indigo-200 bg-indigo-50/50 p-6">
        <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div class="flex items-center gap-4">
            <div
              class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm"
            >
              <Award class="h-7 w-7" />
            </div>
            <div>
              <p class="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                测验结果已保存
              </p>
              <h3 class="mt-0.5 text-2xl font-bold text-slate-900">
                {{ latestResult.score }} 分
                <span class="ml-1.5 text-sm font-medium text-slate-600">
                  （答对 {{ latestResult.correctCount }} / {{ questions.length }} 题）
                </span>
              </h3>
              <p class="mt-1 text-xs text-slate-600">
                {{
                  latestResult.wrongCount === 0
                    ? '全部答对！说明你对本节知识点掌握非常扎实。'
                    : `共有 ${latestResult.wrongCount} 道错题，已自动收录到测验中心「错题本记录」供随时复盘。`
                }}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button type="button" class="ep-btn-secondary text-xs" @click="handleRetry">
              <RotateCcw class="h-3.5 w-3.5" />
              <span>重新作答</span>
            </button>
            <RouterLink to="/app/quizzes" class="ep-btn-primary text-xs">
              返回测验中心
            </RouterLink>
          </div>
        </div>
      </section>

      <!-- 题目列表 -->
      <section class="space-y-4">
        <article
          v-for="(q, index) in questions"
          :key="q.id"
          class="ep-card p-5 sm:p-6"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-1.5">
              <div class="flex items-center gap-2">
                <span
                  class="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700"
                >
                  Q{{ index + 1 }}
                </span>
                <span class="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                  {{ q.question_type === 'single_choice' ? '单选题' : '判断题' }}
                </span>
              </div>
              <h3 class="text-sm font-semibold leading-relaxed text-slate-900 sm:text-[15px]">
                {{ q.question_text }}
              </h3>
            </div>

            <div v-if="submitted" class="shrink-0">
              <span
                v-if="selectedAnswers[q.id] === q.correct_answer"
                class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
              >
                <CheckCircle2 class="h-3.5 w-3.5" />
                回答正确
              </span>
              <span
                v-else
                class="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700"
              >
                <XCircle class="h-3.5 w-3.5" />
                已记入错题
              </span>
            </div>
          </div>

          <!-- 选项列表 -->
          <div class="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              v-for="(option, optIdx) in q.options"
              :key="`${q.id}-${optIdx}`"
              type="button"
              :disabled="submitted || submitting"
              class="flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition"
              :class="[
                !submitted && selectedAnswers[q.id] === option
                  ? 'border-indigo-600 bg-indigo-50/70 font-medium text-indigo-900 ring-1 ring-indigo-600/20'
                  : !submitted
                    ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    : option === q.correct_answer
                      ? 'border-emerald-500 bg-emerald-50/70 font-medium text-emerald-900'
                      : selectedAnswers[q.id] === option
                        ? 'border-red-400 bg-red-50/70 text-red-900'
                        : 'border-slate-200 bg-slate-50/50 text-slate-400',
              ]"
              @click="selectOption(q.id, option)"
            >
              <span
                class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold"
                :class="
                  selectedAnswers[q.id] === option
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-300 bg-white text-slate-500'
                "
              >
                {{ String.fromCharCode(65 + optIdx) }}
              </span>
              <span>{{ option }}</span>
            </button>
          </div>

          <!-- 提交后展示正确答案与详细解析 -->
          <div
            v-if="submitted"
            class="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs leading-relaxed text-slate-700"
          >
            <p>
              <strong class="text-slate-900">正确答案：</strong>
              <span class="font-semibold text-emerald-700">{{ q.correct_answer }}</span>
            </p>
            <p class="mt-1.5">
              <strong class="text-slate-900">详细解析：</strong>{{ q.explanation }}
            </p>
          </div>
        </article>
      </section>

      <!-- 底部提交按钮 -->
      <div v-if="!submitted" class="flex items-center justify-end gap-3 pb-2">
        <button
          type="button"
          class="ep-btn-primary !px-6 !py-2.5 disabled:opacity-60"
          :disabled="submitting"
          @click="handleSubmitQuiz"
        >
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          <ClipboardCheck v-else class="h-4 w-4" />
          <span>{{ submitting ? '正在判分并保存...' : '提交测验并查看解析' }}</span>
        </button>
      </div>

      <!-- 本套测验历史作答记录 -->
      <section v-if="attempts.length > 0" class="ep-card p-5 sm:p-6">
        <div class="flex items-center gap-2">
          <History class="h-4 w-4 text-indigo-600" />
          <h3 class="text-sm font-semibold text-slate-900">
            本套测验历史成绩（共 {{ attempts.length }} 次）
          </h3>
        </div>
        <div class="mt-3 divide-y divide-slate-100">
          <div
            v-for="(att, idx) in attempts.slice(0, 5)"
            :key="att.id"
            class="flex items-center justify-between gap-3 py-2.5 text-xs"
          >
            <div class="flex items-center gap-2.5">
              <span class="font-mono text-slate-400">#{{ attempts.length - idx }}</span>
              <span class="font-semibold text-slate-900">{{ att.score }} 分</span>
              <span class="text-slate-400">{{ formatShortDateTime(att.created_at) }}</span>
            </div>
            <button
              type="button"
              class="font-medium text-indigo-600 hover:text-indigo-700"
              @click="viewHistoricalAttempt(att)"
            >
              回顾该次解析
            </button>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
