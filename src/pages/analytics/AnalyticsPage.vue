<script setup lang="ts">
import type { EChartsCoreOption } from 'echarts/core'
import {
  Activity,
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import BaseChart from '@/components/common/BaseChart.vue'
import MarkdownRenderer from '@/components/common/MarkdownRenderer.vue'
import StateEmpty from '@/components/common/StateEmpty.vue'
import StateError from '@/components/common/StateError.vue'
import StateLoading from '@/components/common/StateLoading.vue'
import { generateLearningSummaryWithAI } from '@/services/ai'
import { fetchAnalyticsData, type AnalyticsReportData } from '@/services/analytics'
import { useToastStore } from '@/stores/toast'
import { formatMinutes, formatShortDateTime } from '@/utils/format'

const toast = useToastStore()

const report = ref<AnalyticsReportData | null>(null)
const loading = ref(true)
const loadError = ref('')
const range = ref<'7d' | '30d'>('7d')

/** AI 阶段学习总结状态（调用 action: "learning_summary"） */
const generatingSummary = ref(false)
const summaryMd = ref('')
const summaryError = ref('')
const summaryUsage = ref<{ model: string; total_tokens: number | null } | null>(null)

async function loadAnalytics() {
  loading.value = true
  loadError.value = ''
  try {
    report.value = await fetchAnalyticsData()
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '加载学习分析数据失败，请重试。'
  } finally {
    loading.value = false
  }
}

const currentTrend = computed(() => {
  if (!report.value) return []
  return range.value === '7d' ? report.value.trend7d : report.value.trend30d
})

const hasStudyTrendMinutes = computed(() =>
  currentTrend.value.some((point) => point.minutes > 0),
)

/** 1. 真实学习趋势折线图（ECharts） */
const studyTrendOption = computed<EChartsCoreOption>(() => {
  const points = currentTrend.value
  return {
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#0f172a',
      borderWidth: 0,
      textStyle: { color: '#f8fafc', fontSize: 12 },
    },
    grid: { top: 24, right: 16, bottom: 28, left: 44 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: points.map((p) => p.label),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisLabel: { color: '#64748b', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      name: '分钟',
      minInterval: 5,
      nameTextStyle: { color: '#94a3b8', fontSize: 11 },
      splitLine: { lineStyle: { color: '#f1f5f9' } },
      axisLabel: { color: '#64748b', fontSize: 11 },
    },
    series: [
      {
        name: '学习时长（分钟）',
        type: 'line',
        smooth: true,
        symbolSize: 7,
        itemStyle: { color: '#4f46e5' },
        lineStyle: { width: 2.5, color: '#4f46e5' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(79, 70, 229, 0.22)' },
              { offset: 1, color: 'rgba(79, 70, 229, 0.01)' },
            ],
          },
        },
        data: points.map((p) => p.minutes),
      },
    ],
  }
})

/** 2. 真实测验得分变化图（ECharts） */
const quizScoreOption = computed<EChartsCoreOption>(() => {
  const series = report.value?.quizScoreSeries ?? []
  return {
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#0f172a',
      borderWidth: 0,
      textStyle: { color: '#f8fafc', fontSize: 12 },
    },
    grid: { top: 24, right: 16, bottom: 32, left: 44 },
    xAxis: {
      type: 'category',
      data: series.map((item) => item.label),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisLabel: { color: '#64748b', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      splitLine: { lineStyle: { color: '#f1f5f9' } },
      axisLabel: { color: '#64748b', fontSize: 11, formatter: '{value}分' },
    },
    series: [
      {
        name: '测验得分',
        type: 'bar',
        barMaxWidth: 32,
        itemStyle: {
          color: '#0f172a',
          borderRadius: [6, 6, 0, 0],
        },
        data: series.map((item) => item.score),
      },
    ],
  }
})

const actionLabels: Record<string, string> = {
  generate_course: 'AI 生成课程',
  chat: 'AI 助教对话',
  generate_quiz: 'AI 生成测验',
  learning_summary: 'AI 学习总结',
}

/** 调用 ai-service (action: "learning_summary") 生成基于真实数据的学习总结 */
async function handleGenerateAiSummary() {
  if (generatingSummary.value) return
  generatingSummary.value = true
  summaryError.value = ''

  try {
    const res = await generateLearningSummaryWithAI()
    summaryMd.value = res.summaryMd
    summaryUsage.value = res.usage ?? null
    toast.success('AI 学习总结已生成！')
    // 同步刷新底部 ai_usage_logs 记录
    void loadAnalytics()
  } catch (err) {
    summaryError.value =
      err instanceof Error ? err.message : '生成 AI 学习总结失败，请稍后重试。'
  } finally {
    generatingSummary.value = false
  }
}

onMounted(() => {
  void loadAnalytics()
})
</script>

<template>
  <div class="space-y-6">
    <!-- 1. 加载状态 -->
    <StateLoading
      v-if="loading"
      label="正在分析你的真实学习数据..."
      hint="正在统计学习趋势、课程完成率、测验得分与 AI 使用记录"
    />

    <!-- 2. 错误状态 -->
    <StateError
      v-else-if="loadError"
      title="学习分析加载失败"
      :message="loadError"
      retry-label="重新加载"
      @retry="loadAnalytics"
    />

    <!-- 3. 完整空状态（账号尚无任何学习数据） -->
    <StateEmpty
      v-else-if="report && !report.hasAnyData"
      title="暂无足够的学习统计数据"
      description="所有统计图表均来自你的真实学习记录。先创建一门 AI 课程、完成章节阅读或提交一次测验，这里就会自动生成你的专属学习分析报告。"
      :icon="BarChart3"
    >
      <RouterLink to="/app/courses/create" class="ep-btn-primary">
        <Sparkles class="h-4 w-4" />
        <span>创建第一门 AI 课程</span>
      </RouterLink>
    </StateEmpty>

    <!-- 4. 真实数据分析报表 -->
    <template v-else-if="report">
      <!-- 顶部摘要指标与刷新按钮 -->
      <section class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div class="ep-card p-4 sm:p-5">
          <div class="flex items-center justify-between text-xs text-slate-500">
            <span>累计完成章节</span>
            <CheckCircle2 class="h-4 w-4 text-emerald-600" />
          </div>
          <p class="mt-2 text-2xl font-semibold text-slate-900">
            {{ report.completedLessonCount }} 章
          </p>
          <p class="mt-1 text-xs text-slate-500">共 {{ report.courseCount }} 门课程</p>
        </div>

        <div class="ep-card p-4 sm:p-5">
          <div class="flex items-center justify-between text-xs text-slate-500">
            <span>累计学习时长</span>
            <Clock class="h-4 w-4 text-indigo-600" />
          </div>
          <p class="mt-2 text-2xl font-semibold text-slate-900">
            {{ formatMinutes(report.totalStudyMinutes) }}
          </p>
          <p class="mt-1 text-xs text-slate-500">按已完成章节时长累计</p>
        </div>

        <div class="ep-card p-4 sm:p-5">
          <div class="flex items-center justify-between text-xs text-slate-500">
            <span>测验平均分</span>
            <Award class="h-4 w-4 text-amber-600" />
          </div>
          <p class="mt-2 text-2xl font-semibold text-slate-900">
            {{ report.averageQuizScore !== null ? `${report.averageQuizScore} 分` : '--' }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            累计提交 {{ report.quizScoreSeries.length }} 次测验
          </p>
        </div>

        <div class="ep-card p-4 sm:p-5">
          <div class="flex items-center justify-between text-xs text-slate-500">
            <span>AI 助手调用</span>
            <Cpu class="h-4 w-4 text-navy-900" />
          </div>
          <p class="mt-2 text-2xl font-semibold text-slate-900">{{ report.totalAiCalls }} 次</p>
          <p class="mt-1 text-xs text-slate-500">
            {{ report.totalAiTokens > 0 ? `累计 ${report.totalAiTokens.toLocaleString()} tokens` : '按真实调用日志统计' }}
          </p>
        </div>
      </section>

      <!-- AI 个性化学习总结卡片（action: learning_summary） -->
      <section class="ep-card p-5 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Sparkles class="h-4 w-4" />
            </div>
            <div>
              <h2 class="text-base font-semibold text-slate-900">AI 阶段学习总结与建议</h2>
              <p class="text-xs text-slate-500">
                基于你的真实课程进度、测验得分与错题生成个性化复盘（绝不虚构数据）
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="ep-btn-secondary !px-2.5 text-xs"
              title="刷新统计数据"
              @click="loadAnalytics"
            >
              <RefreshCw class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              class="ep-btn-primary text-xs disabled:opacity-60"
              :disabled="generatingSummary"
              @click="handleGenerateAiSummary"
            >
              <Loader2 v-if="generatingSummary" class="h-3.5 w-3.5 animate-spin" />
              <Sparkles v-else class="h-3.5 w-3.5" />
              <span>{{ generatingSummary ? 'AI 正在分析总结...' : summaryMd ? '重新生成学习总结' : '生成 AI 学习总结' }}</span>
            </button>
          </div>
        </div>

        <p
          v-if="summaryError"
          class="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          {{ summaryError }}
        </p>

        <div
          v-if="summaryMd"
          class="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/35 p-4 sm:p-5"
        >
          <div
            v-if="summaryUsage"
            class="mb-3 flex justify-end text-[11px] font-mono text-slate-400"
          >
            {{ summaryUsage.model
            }}{{ summaryUsage.total_tokens ? ` · ${summaryUsage.total_tokens} tokens` : '' }}
          </div>
          <MarkdownRenderer :content="summaryMd" compact />
        </div>
      </section>

      <!-- 第一行：两个真实 ECharts 图表 -->
      <section class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <!-- 学习趋势折线图 -->
        <div class="ep-card p-5 sm:p-6">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-base font-semibold text-slate-900">学习趋势折线图</h2>
              <p class="mt-0.5 text-xs text-slate-500">基于已完成章节统计每日投入分钟数</p>
            </div>

            <div class="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                class="rounded-md px-2.5 py-1 font-medium transition"
                :class="range === '7d' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'"
                @click="range = '7d'"
              >
                近 7 天
              </button>
              <button
                type="button"
                class="rounded-md px-2.5 py-1 font-medium transition"
                :class="range === '30d' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'"
                @click="range = '30d'"
              >
                近 30 天
              </button>
            </div>
          </div>

          <div
            v-if="!hasStudyTrendMinutes"
            class="mt-6 flex h-[240px] flex-col items-center justify-center rounded-xl bg-slate-50 px-4 text-center"
          >
            <Clock class="h-6 w-6 text-slate-400" />
            <p class="mt-2 text-xs font-medium text-slate-700">该时间段内暂无已完成章节记录</p>
            <p class="mt-1 text-xs text-slate-500">
              在章节学习页点击「标记为已完成」后，趋势折线图将实时绘制你的学习曲线。
            </p>
          </div>
          <div v-else class="mt-4">
            <BaseChart :option="studyTrendOption" height="260px" />
          </div>
        </div>

        <!-- 测验得分变化 -->
        <div class="ep-card p-5 sm:p-6">
          <div>
            <h2 class="text-base font-semibold text-slate-900">测验得分变化</h2>
            <p class="mt-0.5 text-xs text-slate-500">按时间顺序对比历次真实章节自测成绩</p>
          </div>

          <div
            v-if="report.quizScoreSeries.length === 0"
            class="mt-6 flex h-[240px] flex-col items-center justify-center rounded-xl bg-slate-50 px-4 text-center"
          >
            <Award class="h-6 w-6 text-slate-400" />
            <p class="mt-2 text-xs font-medium text-slate-700">还没有测验成绩记录</p>
            <p class="mt-1 text-xs text-slate-500">
              完成一次章节 5 题自测提交后，这里会自动展示你的得分成长柱状图。
            </p>
          </div>
          <div v-else class="mt-4">
            <BaseChart :option="quizScoreOption" height="260px" />
          </div>
        </div>
      </section>

      <!-- 第二行：课程完成率 + 错题统计 -->
      <section class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- 课程完成率 -->
        <div class="ep-card p-5 sm:p-6 lg:col-span-7">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <BookOpen class="h-4 w-4 text-indigo-600" />
              <h3 class="text-base font-semibold text-slate-900">课程完成率</h3>
            </div>
            <RouterLink
              to="/app/courses"
              class="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              管理课程
            </RouterLink>
          </div>

          <p
            v-if="report.courseCompletions.length === 0"
            class="mt-6 rounded-xl bg-slate-50 py-8 text-center text-xs text-slate-500"
          >
            尚未创建课程，创建后将在此统计每门课的真实完成进度。
          </p>

          <div v-else class="mt-5 space-y-4">
            <div v-for="item in report.courseCompletions" :key="item.id" class="space-y-1.5">
              <div class="flex items-center justify-between gap-2 text-xs">
                <RouterLink
                  :to="`/app/courses/${item.id}`"
                  class="truncate font-medium text-slate-800 hover:text-indigo-600"
                >
                  {{ item.title }}
                </RouterLink>
                <span class="shrink-0 font-semibold text-slate-700">
                  {{ item.completed }} / {{ item.total }} 章（{{ item.rate }}%）
                </span>
              </div>
              <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  class="h-full rounded-full transition-all duration-300"
                  :class="item.rate === 100 ? 'bg-emerald-500' : 'bg-indigo-600'"
                  :style="{ width: `${item.rate}%` }"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- 错题统计 -->
        <div class="ep-card p-5 sm:p-6 lg:col-span-5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <AlertCircle class="h-4 w-4 text-amber-600" />
              <h3 class="text-base font-semibold text-slate-900">各课程错题统计</h3>
            </div>
            <RouterLink
              to="/app/quizzes"
              class="inline-flex items-center text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>去复盘错题</span>
            </RouterLink>
          </div>

          <p
            v-if="report.wrongStatsByCourse.length === 0"
            class="mt-6 rounded-xl bg-slate-50 py-8 text-center text-xs text-slate-500"
          >
            暂无课程与错题记录。
          </p>

          <div v-else class="mt-4 divide-y divide-slate-100">
            <div
              v-for="row in report.wrongStatsByCourse"
              :key="row.courseId"
              class="flex items-center justify-between gap-2 py-3 text-xs"
            >
              <span class="truncate font-medium text-slate-700">{{ row.courseTitle }}</span>
              <span
                class="shrink-0 rounded-full px-2.5 py-0.5 font-semibold"
                :class="
                  row.wrongCount > 0
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-emerald-50 text-emerald-700'
                "
              >
                {{ row.wrongCount > 0 ? `${row.wrongCount} 道待复盘` : '暂无错题' }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- 第三行：最近学习活动 + AI 使用记录 -->
      <section class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- 最近学习活动 -->
        <div class="ep-card p-5 sm:p-6 lg:col-span-5">
          <div class="flex items-center gap-2">
            <Activity class="h-4 w-4 text-indigo-600" />
            <h3 class="text-base font-semibold text-slate-900">最近学习活动</h3>
          </div>

          <p
            v-if="report.recentActivities.length === 0"
            class="mt-6 rounded-xl bg-slate-50 py-8 text-center text-xs text-slate-500"
          >
            暂无学习活动动态。
          </p>

          <div v-else class="mt-4 divide-y divide-slate-100">
            <RouterLink
              v-for="act in report.recentActivities"
              :key="act.id"
              :to="act.to"
              class="block py-3 transition hover:bg-slate-50/80 -mx-2 px-2 rounded-lg"
            >
              <div class="flex items-start justify-between gap-2">
                <p class="text-xs font-semibold text-slate-900">{{ act.title }}</p>
                <span class="shrink-0 text-[11px] text-slate-400">
                  {{ formatShortDateTime(act.timestamp) }}
                </span>
              </div>
              <p class="mt-0.5 text-xs text-slate-500">{{ act.subtitle }}</p>
            </RouterLink>
          </div>
        </div>

        <!-- 真实 AI 使用记录表（ai_usage_logs） -->
        <div class="ep-card overflow-hidden lg:col-span-7">
          <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div class="flex items-center gap-2">
              <Cpu class="h-4 w-4 text-indigo-600" />
              <div>
                <h3 class="text-base font-semibold text-slate-900">AI 使用记录</h3>
                <p class="text-xs text-slate-500">
                  来自 <code class="font-mono">ai_usage_logs</code> 真实服务端调用日志（最近 20 条）
                </p>
              </div>
            </div>
          </div>

          <p
            v-if="report.aiUsageLogs.length === 0"
            class="px-6 py-10 text-center text-xs text-slate-500"
          >
            暂无 AI 调用日志，使用 AI 生成课程、助教对话或出题后会自动记录在这里。
          </p>

          <div v-else class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50/80 text-slate-500">
                <tr>
                  <th class="px-5 py-3 font-medium sm:px-6">操作类型</th>
                  <th class="px-4 py-3 font-medium">使用模型</th>
                  <th class="px-4 py-3 font-medium">Token 消耗</th>
                  <th class="px-5 py-3 text-right font-medium sm:px-6">调用时间</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-slate-700">
                <tr v-for="log in report.aiUsageLogs" :key="log.id" class="hover:bg-slate-50/60">
                  <td class="px-5 py-3 font-medium text-slate-900 sm:px-6">
                    <span
                      class="inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                    >
                      {{ actionLabels[log.action] ?? log.action }}
                    </span>
                  </td>
                  <td class="px-4 py-3 font-mono text-slate-600">{{ log.model }}</td>
                  <td class="px-4 py-3">
                    {{ typeof log.total_tokens === 'number' ? log.total_tokens.toLocaleString() : '--' }}
                  </td>
                  <td class="px-5 py-3 text-right text-slate-400 sm:px-6">
                    {{ formatShortDateTime(log.created_at) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
