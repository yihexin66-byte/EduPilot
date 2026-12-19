<script setup lang="ts">
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import StateEmpty from '@/components/common/StateEmpty.vue'
import StateError from '@/components/common/StateError.vue'
import StateLoading from '@/components/common/StateLoading.vue'
import {
  deleteQuiz,
  fetchQuizzesOverview,
  type MistakeRecordItem,
  type QuizCardSummary,
} from '@/services/quizzes'
import { useToastStore } from '@/stores/toast'
import { formatShortDateTime } from '@/utils/format'

const toast = useToastStore()

const activeTab = ref<'all' | 'mistakes'>('all')
const quizCards = ref<QuizCardSummary[]>([])
const mistakes = ref<MistakeRecordItem[]>([])
const averageScore = ref<number | null>(null)
const totalAttempts = ref(0)

const loading = ref(true)
const loadError = ref('')
const pendingDeleteQuiz = ref<QuizCardSummary | null>(null)
const deleting = ref(false)

async function loadOverview() {
  loading.value = true
  loadError.value = ''
  try {
    const data = await fetchQuizzesOverview()
    quizCards.value = data.quizCards
    mistakes.value = data.mistakes
    averageScore.value = data.averageScore
    totalAttempts.value = data.totalAttempts
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '加载测验中心数据失败，请重试。'
  } finally {
    loading.value = false
  }
}

const averageScoreText = computed(() =>
  averageScore.value !== null ? `${averageScore.value} 分` : '--',
)

async function confirmDeleteQuiz() {
  if (!pendingDeleteQuiz.value || deleting.value) return
  const target = pendingDeleteQuiz.value
  deleting.value = true
  try {
    await deleteQuiz(target.id)
    pendingDeleteQuiz.value = null
    toast.success(`已删除测验「${target.title}」`)
    await loadOverview()
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '删除测验失败，请重试。')
  } finally {
    deleting.value = false
  }
}

onMounted(() => {
  void loadOverview()
})
</script>

<template>
  <div class="space-y-6">
    <!-- 1. 加载状态 -->
    <StateLoading
      v-if="loading"
      label="正在加载你的测验与错题记录..."
      hint="正在读取测验题库、历史得分与错题汇总"
    />

    <!-- 2. 错误状态 -->
    <StateError
      v-else-if="loadError"
      title="测验中心加载失败"
      :message="loadError"
      retry-label="重新加载"
      @retry="loadOverview"
    />

    <!-- 3. 真实测验中心主内容 -->
    <template v-else>
      <!-- 顶部测验概览指标 -->
      <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div class="ep-card p-5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">已生成测验</span>
            <ClipboardCheck class="h-4 w-4 text-indigo-600" />
          </div>
          <p class="mt-2 text-2xl font-semibold text-slate-900">{{ quizCards.length }} 套</p>
          <p class="mt-1 text-xs text-slate-500">每套包含 5 道单选与判断题</p>
        </div>

        <div class="ep-card p-5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">自测平均分</span>
            <Award class="h-4 w-4 text-emerald-600" />
          </div>
          <p class="mt-2 text-2xl font-semibold text-slate-900">{{ averageScoreText }}</p>
          <p class="mt-1 text-xs text-slate-500">累计完成 {{ totalAttempts }} 次提交</p>
        </div>

        <div class="ep-card p-5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">待复盘错题</span>
            <AlertCircle class="h-4 w-4 text-amber-600" />
          </div>
          <p class="mt-2 text-2xl font-semibold text-slate-900">{{ mistakes.length }} 题</p>
          <p class="mt-1 text-xs text-slate-500">重测答对后自动移出错题本</p>
        </div>
      </section>

      <!-- Tab 切换与操作条 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            class="rounded-lg px-4 py-1.5 text-xs font-medium transition"
            :class="
              activeTab === 'all'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            "
            @click="activeTab = 'all'"
          >
            全部测验（{{ quizCards.length }}）
          </button>
          <button
            type="button"
            class="rounded-lg px-4 py-1.5 text-xs font-medium transition"
            :class="
              activeTab === 'mistakes'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            "
            @click="activeTab = 'mistakes'"
          >
            错题本记录（{{ mistakes.length }}）
          </button>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="ep-btn-secondary !px-2.5 text-xs"
            title="刷新数据"
            @click="loadOverview"
          >
            <RefreshCw class="h-3.5 w-3.5" />
          </button>
          <RouterLink to="/app/courses" class="ep-btn-primary text-xs">
            <Sparkles class="h-3.5 w-3.5" />
            <span>去课程章节生成新测验</span>
          </RouterLink>
        </div>
      </div>

      <!-- Tab 1：全部测验列表 -->
      <section v-if="activeTab === 'all'">
        <StateEmpty
          v-if="quizCards.length === 0"
          title="还没有生成任何章节测验"
          description="进入任意课程的章节学习页，点击右侧“生成本节 5 道 AI 练习题”，AI 将紧扣章节讲义为你出题。"
          :icon="ClipboardCheck"
        >
          <RouterLink to="/app/courses" class="ep-btn-primary">
            <BookOpen class="h-4 w-4" />
            <span>前往我的课程选择章节</span>
          </RouterLink>
        </StateEmpty>

        <div v-else class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <article
            v-for="quiz in quizCards"
            :key="quiz.id"
            class="ep-card ep-card-hover flex flex-col justify-between p-5 sm:p-6"
          >
            <div>
              <div class="flex items-start justify-between gap-3">
                <span
                  class="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700"
                >
                  <BookOpen class="h-3 w-3" />
                  {{ quiz.courseTitle }}
                </span>

                <span
                  v-if="quiz.latestScore !== null"
                  class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  :class="
                    quiz.latestScore >= 80
                      ? 'bg-emerald-50 text-emerald-700'
                      : quiz.latestScore >= 60
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-red-50 text-red-700'
                  "
                >
                  最近 {{ quiz.latestScore }} 分
                </span>
                <span
                  v-else
                  class="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500"
                >
                  待作答
                </span>
              </div>

              <h3 class="mt-3 text-base font-semibold text-slate-900">{{ quiz.title }}</h3>
              <p class="mt-1 text-xs text-slate-500">关联章节：{{ quiz.lessonTitle }}</p>
            </div>

            <div class="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <div class="text-xs text-slate-500">
                <span>共 {{ quiz.questionCount }} 题</span>
                <span v-if="quiz.attemptCount > 0" class="ml-1.5 text-slate-400">
                  · 已测 {{ quiz.attemptCount }} 次
                </span>
                <span v-if="quiz.lastAttemptAt" class="ml-1.5 hidden text-slate-400 sm:inline">
                  · {{ formatShortDateTime(quiz.lastAttemptAt) }}
                </span>
              </div>

              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  class="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  title="删除该测验"
                  @click="pendingDeleteQuiz = quiz"
                >
                  <Trash2 class="h-4 w-4" />
                </button>
                <RouterLink :to="`/app/quizzes/${quiz.id}`" class="ep-btn-primary !py-1.5 text-xs">
                  <span>{{ quiz.attemptCount > 0 ? '再次自测' : '开始答题' }}</span>
                </RouterLink>
              </div>
            </div>
          </article>
        </div>
      </section>

      <!-- Tab 2：真实错题本回顾 -->
      <section v-else class="space-y-4">
        <StateEmpty
          v-if="mistakes.length === 0"
          title="当前没有待复盘的错题"
          description="当你提交测验后，所有答错的题目都会自动汇总在这里并附带正确答案和解析；重测答对后会自动移出。"
          :icon="CheckCircle2"
        />

        <article
          v-for="item in mistakes"
          :key="item.key"
          class="ep-card p-5 sm:p-6"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-md bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                {{ item.quizTitle }}
              </span>
              <span class="text-xs text-slate-400">{{ item.courseTitle }}</span>
            </div>
            <span class="text-xs text-slate-400">{{ formatShortDateTime(item.attemptedAt) }}</span>
          </div>

          <h3 class="mt-3 text-sm font-semibold text-slate-900">{{ item.questionText }}</h3>

          <div class="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div class="rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs">
              <span class="font-medium text-red-700">你的选择：</span>
              <span class="text-red-900">{{ item.userAnswer }}</span>
            </div>
            <div class="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
              <span class="font-medium text-emerald-700">正确答案：</span>
              <span class="font-semibold text-emerald-900">{{ item.correctAnswer }}</span>
            </div>
          </div>

          <div class="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
            <strong class="text-slate-800">答案解析：</strong>{{ item.explanation }}
          </div>

          <div class="mt-4 flex flex-wrap items-center justify-end gap-3">
            <RouterLink
              :to="`/app/lessons/${item.lessonId}`"
              class="text-xs font-medium text-slate-500 hover:text-indigo-600"
            >
              回到原章节复习
            </RouterLink>
            <RouterLink
              :to="`/app/quizzes/${item.quizId}`"
              class="inline-flex items-center text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>重新练习整套测验</span>
            </RouterLink>
          </div>
        </article>
      </section>
    </template>

    <!-- 删除测验确认弹窗 -->
    <div
      v-if="pendingDeleteQuiz"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]"
      @click.self="!deleting && (pendingDeleteQuiz = null)"
    >
      <div class="ep-card w-full max-w-md p-6 shadow-xl">
        <h3 class="text-base font-semibold text-slate-900">确认删除该测验？</h3>
        <p class="mt-2 text-sm leading-relaxed text-slate-600">
          删除测验「<strong class="text-slate-900">{{ pendingDeleteQuiz.title }}</strong>」将同步删除其题目与历史答题记录，无法撤销。
        </p>
        <div class="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            class="ep-btn-secondary"
            :disabled="deleting"
            @click="pendingDeleteQuiz = null"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-60"
            :disabled="deleting"
            @click="confirmDeleteQuiz"
          >
            <Loader2 v-if="deleting" class="h-4 w-4 animate-spin" />
            <span>{{ deleting ? '删除中...' : '确认删除' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
