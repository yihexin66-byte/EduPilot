<script setup lang="ts">
import {
  ArrowLeft,
  BookOpen,
  BotMessageSquare,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  Sparkles,
} from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MarkdownRenderer from '@/components/common/MarkdownRenderer.vue'
import StateEmpty from '@/components/common/StateEmpty.vue'
import StateError from '@/components/common/StateError.vue'
import StateLoading from '@/components/common/StateLoading.vue'
import { generateQuizWithAI } from '@/services/ai'
import { updateCourse } from '@/services/courses'
import { fetchLessonDetail, upsertLessonProgress } from '@/services/lessons'
import { createQuizWithQuestions, fetchLessonQuizzes } from '@/services/quizzes'
import { useToastStore } from '@/stores/toast'
import type { Course, Lesson, LessonProgressStatus, Quiz } from '@/types/models'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()

const currentLesson = ref<Lesson | null>(null)
const currentCourse = ref<Course | null>(null)
const siblingLessons = ref<Lesson[]>([])
const progressMap = ref<Record<string, LessonProgressStatus>>({})
const lessonQuizzes = ref<Quiz[]>([])

const loading = ref(true)
const loadError = ref('')
const savingProgress = ref(false)
const generatingQuiz = ref(false)
const quizGenerateError = ref('')

/** 递增请求序号：防止快速点击“上一章/下一章”时旧请求覆盖新章节内容 */
let loadSeq = 0

async function loadLesson() {
  const lessonId = String(route.params.id ?? '')
  if (!lessonId) return

  const currentSeq = ++loadSeq
  loading.value = true
  loadError.value = ''
  quizGenerateError.value = ''
  try {
    const [data, existingQuizzes] = await Promise.all([
      fetchLessonDetail(lessonId),
      fetchLessonQuizzes(lessonId).catch(() => [] as Quiz[]),
    ])
    if (currentSeq !== loadSeq) return
    if (!data) {
      currentLesson.value = null
      currentCourse.value = null
      siblingLessons.value = []
      lessonQuizzes.value = []
      return
    }

    currentLesson.value = data.lesson
    currentCourse.value = data.course
    siblingLessons.value = data.siblingLessons
    progressMap.value = { ...data.progressMap }
    lessonQuizzes.value = existingQuizzes

    // 首次进入“未开始”的章节时，自动记录为“学习中”
    if (!progressMap.value[lessonId] || progressMap.value[lessonId] === 'not_started') {
      try {
        await upsertLessonProgress(lessonId, 'in_progress')
        if (currentSeq === loadSeq) {
          progressMap.value[lessonId] = 'in_progress'
        }
      } catch {
        // 自动记录失败不影响阅读
      }
    }
  } catch (err) {
    if (currentSeq !== loadSeq) return
    loadError.value = err instanceof Error ? err.message : '加载章节内容失败，请重试。'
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
    void loadLesson()
  },
  { immediate: true },
)

const currentIndex = computed(() =>
  currentLesson.value
    ? siblingLessons.value.findIndex((l) => l.id === currentLesson.value!.id)
    : -1,
)

const prevLesson = computed(() =>
  currentIndex.value > 0 ? siblingLessons.value[currentIndex.value - 1] : null,
)

const nextLesson = computed(() =>
  currentIndex.value >= 0 && currentIndex.value < siblingLessons.value.length - 1
    ? siblingLessons.value[currentIndex.value + 1]
    : null,
)

const isCompleted = computed(() =>
  currentLesson.value ? progressMap.value[currentLesson.value.id] === 'completed' : false,
)

/** 切换当前章节的“已完成 / 学习中”状态并持久化到 PostgreSQL */
async function toggleCompleted() {
  if (!currentLesson.value || !currentCourse.value || savingProgress.value) return
  const lessonId = currentLesson.value.id
  const nextStatus: LessonProgressStatus = isCompleted.value ? 'in_progress' : 'completed'

  savingProgress.value = true
  try {
    await upsertLessonProgress(lessonId, nextStatus)
    progressMap.value[lessonId] = nextStatus

    // 若整门课程全部章节均已完成，自动同步更新课程状态为 completed
    const allCompleted =
      siblingLessons.value.length > 0 &&
      siblingLessons.value.every((item) => progressMap.value[item.id] === 'completed')

    if (allCompleted && currentCourse.value.status !== 'completed') {
      currentCourse.value = await updateCourse(currentCourse.value.id, { status: 'completed' })
      toast.success('恭喜！本课程全部章节已完成，课程状态已自动更新为「已完成」')
    } else if (nextStatus === 'completed') {
      toast.success('本章节已标记为「已完成」并保存进度！')
    } else {
      toast.info('已将本章节切换回「学习中」')
    }
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '保存学习进度失败，请重试。')
  } finally {
    savingProgress.value = false
  }
}

/** 调用 AI 根据当前章节内容真实生成 5 道单选/判断题并存入数据库 */
async function handleGenerateQuiz() {
  if (!currentLesson.value || generatingQuiz.value) return
  generatingQuiz.value = true
  quizGenerateError.value = ''

  try {
    const { draft } = await generateQuizWithAI(currentLesson.value.id)
    const createdQuiz = await createQuizWithQuestions(draft)
    toast.success('已生成本章节 5 道 AI 练习题，马上开始自测！')
    await router.push(`/app/quizzes/${createdQuiz.id}`)
  } catch (err) {
    quizGenerateError.value =
      err instanceof Error ? err.message : '生成练习题失败，请稍后重试。'
  } finally {
    generatingQuiz.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <!-- 1. 加载状态 -->
    <StateLoading
      v-if="loading"
      label="正在加载章节讲义..."
      hint="正在从数据库读取 Markdown 教学内容与学习进度"
    />

    <!-- 2. 错误状态 -->
    <StateError
      v-else-if="loadError"
      title="章节加载失败"
      :message="loadError"
      retry-label="重新加载"
      @retry="loadLesson"
    />

    <!-- 3. 章节不存在 -->
    <StateEmpty
      v-else-if="!currentLesson || !currentCourse"
      title="未找到该章节"
      description="该章节可能已被删除，或不属于当前登录账号。"
      :icon="BookOpen"
    >
      <RouterLink to="/app/courses" class="ep-btn-primary">返回我的课程</RouterLink>
    </StateEmpty>

    <!-- 4. 沉浸式章节学习区 -->
    <template v-else>
      <!-- 顶部学习导航条 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <RouterLink
          :to="`/app/courses/${currentCourse.id}`"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-indigo-600"
        >
          <ArrowLeft class="h-3.5 w-3.5" />
          <span>返回《{{ currentCourse.title }}》目录</span>
        </RouterLink>

        <div class="flex items-center gap-2.5">
          <span class="text-xs text-slate-500">
            第 {{ currentIndex + 1 }} / {{ siblingLessons.length }} 章
          </span>
          <button
            type="button"
            :disabled="savingProgress"
            class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-60"
            :class="
              isCompleted
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100'
                : 'bg-indigo-600 text-white hover:bg-indigo-700'
            "
            @click="toggleCompleted"
          >
            <Loader2 v-if="savingProgress" class="h-3.5 w-3.5 animate-spin" />
            <CheckCircle2 v-else class="h-3.5 w-3.5" />
            <span>{{ isCompleted ? '已完成本章节' : '标记为已完成' }}</span>
          </button>
        </div>
      </div>

      <!-- 双栏学习布局：左侧主讲义 + 右侧学习助手栏 -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <!-- 主讲义内容区 -->
        <article class="ep-card p-6 sm:p-8 lg:col-span-8">
          <header class="border-b border-slate-100 pb-5">
            <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span class="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                {{ currentCourse.subject }}
              </span>
              <span class="inline-flex items-center gap-1">
                <Clock class="h-3.5 w-3.5 text-slate-400" />
                预计阅读 {{ currentLesson.estimated_minutes }} 分钟
              </span>
            </div>

            <h2 class="mt-3 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              {{ currentLesson.title }}
            </h2>
            <p class="mt-2 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
              <strong class="text-slate-800">本节摘要：</strong>{{ currentLesson.summary }}
            </p>
          </header>

          <!-- 安全渲染的 Markdown 教学内容 -->
          <div class="mt-6">
            <MarkdownRenderer :content="currentLesson.content_md" />
          </div>

          <!-- 底部上下章切换 -->
          <footer
            class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6"
          >
            <RouterLink
              v-if="prevLesson"
              :to="`/app/lessons/${prevLesson.id}`"
              class="ep-btn-secondary text-xs"
            >
              <ArrowLeft class="h-3.5 w-3.5" />
              <span>上一章</span>
            </RouterLink>
            <span v-else class="text-xs text-slate-400">已是第一章</span>

            <div class="flex items-center gap-2">
              <button
                type="button"
                class="ep-btn-secondary text-xs"
                :disabled="savingProgress"
                @click="toggleCompleted"
              >
                <CheckCircle2 class="h-3.5 w-3.5 text-emerald-600" />
                <span>{{ isCompleted ? '已完成' : '完成本节' }}</span>
              </button>

              <RouterLink
                v-if="nextLesson"
                :to="`/app/lessons/${nextLesson.id}`"
                class="ep-btn-primary text-xs"
              >
                <span>下一章</span>
              </RouterLink>
            </div>
          </footer>
        </article>

        <!-- 右侧吸顶学习伴侣栏（桌面端完整展示在视口内，随阅读保持可见） -->
        <aside
          class="flex flex-col gap-3.5 lg:sticky lg:top-4 lg:col-span-4 lg:max-h-[calc(100vh-2rem)]"
        >
          <!-- 1. AI 根据当前章节一键生成 5 道练习题 -->
          <div class="ep-card shrink-0 p-4">
            <div class="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ClipboardCheck class="h-4 w-4 text-indigo-600" />
              <span>学完马上测一测</span>
            </div>
            <p class="mt-1.5 text-xs leading-relaxed text-slate-500">
              AI 将根据当前章节讲义生成 5 道单选与判断题，提交后自动判分、给出详细解析并记录错题。
            </p>

            <p
              v-if="quizGenerateError"
              class="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-relaxed text-red-700"
            >
              {{ quizGenerateError }}
            </p>

            <button
              type="button"
              class="ep-btn-primary mt-3 w-full text-xs disabled:opacity-60"
              :disabled="generatingQuiz"
              @click="handleGenerateQuiz"
            >
              <Loader2 v-if="generatingQuiz" class="h-3.5 w-3.5 animate-spin" />
              <Sparkles v-else class="h-3.5 w-3.5" />
              <span>{{ generatingQuiz ? 'AI 正在命题（约 10~25 秒）...' : '生成本节 5 道 AI 练习题' }}</span>
            </button>

            <!-- 若本章节已生成过测验，提供快捷直达入口 -->
            <div v-if="lessonQuizzes.length > 0" class="mt-3 border-t border-slate-100 pt-2.5">
              <p class="text-[11px] font-medium text-slate-400">本节已有测验：</p>
              <div class="mt-1.5 max-h-24 space-y-1 overflow-y-auto pr-0.5">
                <RouterLink
                  v-for="q in lessonQuizzes.slice(0, 3)"
                  :key="q.id"
                  :to="`/app/quizzes/${q.id}`"
                  class="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <span class="truncate">{{ q.title }}</span>
                </RouterLink>
              </div>
            </div>
          </div>

          <!-- 2. 带着上下文问 AI 助教 -->
          <div class="ep-card shrink-0 p-4">
            <div class="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <BotMessageSquare class="h-4 w-4 text-indigo-600" />
              <span>本节内容有疑问？</span>
            </div>
            <p class="mt-1.5 text-xs leading-relaxed text-slate-500">
              进入 AI 助教时将携带当前课程与章节上下文，用通俗案例为你讲透难点。
            </p>
            <RouterLink
              :to="{
                path: '/app/assistant',
                query: { courseId: currentCourse.id, lessonId: currentLesson.id },
              }"
              class="ep-btn-secondary mt-3 w-full text-xs"
            >
              <BotMessageSquare class="h-3.5 w-3.5 text-indigo-600" />
              <span>带着本节内容问助教</span>
            </RouterLink>
          </div>

          <!-- 3. 同课程章节快捷切换 -->
          <div class="ep-card flex min-h-0 flex-1 flex-col p-4">
            <h3 class="shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-400">
              本课程全部章节
            </h3>
            <nav class="mt-2.5 min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
              <RouterLink
                v-for="item in siblingLessons"
                :key="item.id"
                :to="`/app/lessons/${item.id}`"
                class="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs transition"
                :class="
                  item.id === currentLesson.id
                    ? 'bg-indigo-50 font-semibold text-indigo-700 ring-1 ring-indigo-200/70'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                "
              >
                <span class="truncate">{{ item.title }}</span>
                <CheckCircle2
                  v-if="progressMap[item.id] === 'completed'"
                  class="h-3.5 w-3.5 shrink-0 text-emerald-500"
                />
              </RouterLink>
            </nav>
          </div>
        </aside>
      </div>
    </template>
  </div>
</template>
