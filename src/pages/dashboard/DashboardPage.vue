<script setup lang="ts">
import {
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Clock,
  MessageCircle,
  Play,
  Sparkles,
  Star,
} from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import continueLearningThumb from '@/assets/images/continue-learning-thumb.jpg'
import courseWaveThumb from '@/assets/images/course-wave-thumb.jpg'
import heroBannerBg from '@/assets/images/hero-banner-bg.jpg'
import heroPlanetImg from '@/assets/images/hero-planet.png'
import StateEmpty from '@/components/common/StateEmpty.vue'
import StateError from '@/components/common/StateError.vue'
import StateLoading from '@/components/common/StateLoading.vue'
import StatCard from '@/components/dashboard/StatCard.vue'
import { fetchDashboardData, type DashboardSummaryData } from '@/services/analytics'
import { useAuthStore } from '@/stores/auth'
import { formatMinutes, formatShortDateTime } from '@/utils/format'

const authStore = useAuthStore()

const summary = ref<DashboardSummaryData | null>(null)
const loading = ref(true)
const loadError = ref('')

async function loadDashboard() {
  loading.value = true
  loadError.value = ''
  try {
    summary.value = await fetchDashboardData()
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '加载学习总览失败，请重试。'
  } finally {
    loading.value = false
  }
}

const averageQuizScoreText = computed(() => {
  if (!summary.value || summary.value.averageQuizScore === null) return '--'
  return `${summary.value.averageQuizScore} 分`
})

/** 最近正在学习的主推章节（用于 Continue Learning 卡片与 Start Learning 跳转） */
const primaryStudyItem = computed(() => summary.value?.recentStudyItems[0] ?? null)

const startLearningTarget = computed(() => {
  if (primaryStudyItem.value) return `/app/lessons/${primaryStudyItem.value.lessonId}`
  if ((summary.value?.courseCount ?? 0) > 0) return '/app/courses'
  return '/app/courses/create'
})

/** 整体章节完成百分比（用于主卡片进度条直观展示） */
const overallProgressPercent = computed(() => {
  if (!summary.value || summary.value.totalLessonCount <= 0) return 0
  return Math.round((summary.value.completedLessonCount / summary.value.totalLessonCount) * 100)
})

/** 近 7 天最高单日时长（用于柱状图比例与顶部峰值高亮标注） */
const peakWeeklyMinutes = computed(() => {
  const list = summary.value?.weeklyActivity ?? []
  return Math.max(...list.map((item) => item.minutes), 0)
})

const barScaleMax = computed(() => Math.max(peakWeeklyMinutes.value, 30))

const weeklyTotalMinutes = computed(() =>
  (summary.value?.weeklyActivity ?? []).reduce((sum, item) => sum + item.minutes, 0),
)

onMounted(() => {
  void loadDashboard()
})
</script>

<template>
  <div class="space-y-5">
    <!-- ==================== 1. 浓郁蓝调 3D 液态玻璃星球主视觉横幅 ==================== -->
    <section
      class="relative overflow-hidden rounded-[28px] bg-clip-padding shadow-[0_0_0_0.5px_rgba(29,78,216,0.12),inset_0_1px_0.5px_rgba(255,255,255,0.55),0_24px_54px_-18px_rgba(29,78,216,0.26),0_6px_18px_-6px_rgba(29,78,216,0.09)]"
    >
      <!-- 卡片横幅流光丝绸背景 -->
      <img
        :src="heroBannerBg"
        alt=""
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      <!-- 浓郁蓝紫 3D 玻璃土星主视觉素材 -->
      <img
        :src="heroPlanetImg"
        alt=""
        aria-hidden="true"
        class="pointer-events-none absolute top-1/2 -right-10 h-[230px] w-auto max-w-none -translate-y-1/2 select-none object-contain opacity-85 sm:right-2 sm:h-[295px] sm:opacity-100 md:right-6 md:h-[330px] lg:right-12 lg:h-[355px]"
      />
      <!-- 极轻柔左侧可读性过渡层：保留背景流光与右侧玻璃星球的完整色彩层次 -->
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/45 via-white/10 to-transparent sm:from-white/25 sm:via-transparent"
      />

      <div class="relative z-10 flex min-h-[224px] flex-col justify-center px-6 py-7 sm:px-9 sm:py-8">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-white/60 bg-clip-padding px-3 py-1 text-[11px] font-semibold tracking-[0.03em] text-blue-700 backdrop-blur-md shadow-[0_0_0_0.5px_rgba(29,78,216,0.12),inset_0_1px_0.5px_rgba(255,255,255,0.6),0_2px_10px_-3px_rgba(37,99,235,0.14)]"
          >
            <span class="h-1.5 w-1.5 rounded-full bg-gradient-to-tr from-blue-600 to-sky-400" />
            <span>AI 智能学习伴侣</span>
          </span>
        </div>
        <h2
          class="mt-3.5 max-w-lg bg-gradient-to-br from-slate-950 via-[#162954] to-[#1e40af] bg-clip-text text-[27px] font-bold leading-[1.18] tracking-[-0.03em] text-transparent sm:text-[35px]"
        >
          你的专属<br />AI 智能学习伙伴
        </h2>
        <p class="mt-2.5 max-w-md text-[13px] leading-[1.7] text-slate-600 sm:text-[14px]">
          创建 AI 结构化课程、随时助教答疑、章节自测与进度追踪，一站式掌握新技能。
        </p>

        <div class="mt-5 flex flex-wrap items-center gap-3">
          <RouterLink :to="startLearningTarget" class="ep-btn-primary !px-6 !py-2.5 text-xs sm:text-sm">
            <span>开始学习</span>
          </RouterLink>
          <span
            class="hidden rounded-full bg-white/52 bg-clip-padding px-3.5 py-1.5 text-xs font-medium text-slate-700 backdrop-blur-md shadow-[0_0_0_0.5px_rgba(29,78,216,0.12),inset_0_1px_0.5px_rgba(255,255,255,0.58)] sm:inline-flex"
          >
            欢迎回来，{{ authStore.displayName }}
          </span>
        </div>
      </div>
    </section>

    <!-- 加载状态 -->
    <StateLoading
      v-if="loading"
      label="正在汇总你的真实学习数据..."
      hint="正在从数据库读取课程进度、本周学习时长与测验成绩"
    />

    <!-- 错误状态 -->
    <StateError
      v-else-if="loadError"
      title="学习总览加载失败"
      :message="loadError"
      retry-label="重新加载"
      @retry="loadDashboard"
    />

    <!-- 真实数据内容区 -->
    <template v-else-if="summary">
      <!-- ==================== 2. 四张带底部波形的毛玻璃 KPI 卡片 ==================== -->
      <section class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="我的课程"
          :value="summary.courseCount"
          :subtext="summary.courseCount > 0 ? `共 ${summary.totalLessonCount} 个章节` : '开始创建第一门课'"
          :icon="BookOpen"
          tone="indigo"
        />
        <StatCard
          label="已完成章节"
          :value="summary.completedLessonCount"
          :subtext="
            summary.totalLessonCount > 0
              ? `整体进度 ${overallProgressPercent}%`
              : '完成首章开始累计'
          "
          :icon="CheckCircle2"
          tone="emerald"
        />
        <StatCard
          label="累计学习时长"
          :value="formatMinutes(summary.totalStudyMinutes)"
          :subtext="`本周 +${formatMinutes(weeklyTotalMinutes)}`"
          :icon="Clock"
          tone="navy"
        />
        <StatCard
          label="测验平均分"
          :value="averageQuizScoreText"
          :subtext="
            summary.totalQuizAttempts > 0
              ? `已完成 ${summary.totalQuizAttempts} 次测验`
              : '完成测验后展示'
          "
          :icon="Star"
          tone="amber"
        />
      </section>

      <!-- ==================== 3. 中部非对称双栏：继续学习 + 本周学习 ==================== -->
      <section class="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <!-- 左侧：继续学习毛玻璃卡片 -->
        <div class="ep-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-7">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-[16px] font-semibold tracking-[-0.015em] text-slate-900">
              继续学习
            </h3>
            <RouterLink
              to="/app/courses"
              class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-blue-600 transition hover:bg-blue-50/75 hover:text-blue-700"
            >
              <span>查看全部</span>
            </RouterLink>
          </div>

          <!-- 无学习记录时的干净引导空状态 -->
          <div v-if="!primaryStudyItem" class="mt-4">
            <StateEmpty
              title="还没有最近学习记录"
              description="先创建一门 AI 课程并打开章节阅读，你的学习进度就会显示在这里。"
              :icon="BookOpen"
            >
              <RouterLink
                :to="summary.courseCount > 0 ? '/app/courses' : '/app/courses/create'"
                class="ep-btn-primary text-xs"
              >
                <Sparkles class="h-3.5 w-3.5" />
                <span>{{ summary.courseCount > 0 ? '去我的课程开始学习' : '创建第一门 AI 课程' }}</span>
              </RouterLink>
            </StateEmpty>
          </div>

          <!-- 有真实学习记录时复刻参考图 Continue Learning 卡片 -->
          <div v-else class="mt-4 space-y-3.5">
            <RouterLink
              :to="`/app/lessons/${primaryStudyItem.lessonId}`"
              class="group flex flex-col gap-4 rounded-[20px] bg-white/68 bg-clip-padding p-3.5 shadow-[0_0_0_0.5px_rgba(29,78,216,0.1),0_6px_20px_-8px_rgba(37,73,185,0.08)] transition hover:bg-white/92 sm:flex-row sm:items-center"
            >
              <!-- 左侧流光液态玻璃封面图 -->
              <div class="relative h-24 w-full shrink-0 overflow-hidden rounded-2xl sm:w-40">
                <img
                  :src="continueLearningThumb"
                  alt=""
                  class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <div class="absolute inset-0 bg-gradient-to-tr from-blue-600/20 to-transparent" />
              </div>

              <!-- 中间课程与章节进度 -->
              <div class="min-w-0 flex-1 space-y-2">
                <h4
                  class="truncate text-[15px] font-semibold text-slate-900 transition group-hover:text-blue-600"
                >
                  {{ primaryStudyItem.courseTitle }}
                </h4>

                <div class="flex items-center gap-2.5">
                  <div class="h-2 flex-1 overflow-hidden rounded-full bg-blue-100/80">
                    <div
                      class="h-full rounded-full bg-gradient-to-r from-[#3b7bff] to-[#60a5fa] transition-all duration-300"
                      :style="{
                        width: `${primaryStudyItem.status === 'completed' ? 100 : Math.max(overallProgressPercent, 25)}%`,
                      }"
                    />
                  </div>
                  <span class="ep-tabular shrink-0 text-xs font-semibold text-slate-600">
                    {{ primaryStudyItem.status === 'completed' ? '100%' : `${overallProgressPercent}%` }}
                  </span>
                </div>

                <p class="truncate text-xs text-slate-500">
                  {{ primaryStudyItem.lessonTitle }} · {{ formatShortDateTime(primaryStudyItem.updatedAt) }}
                </p>
              </div>

              <!-- 右侧发光蓝色圆形播放按钮 -->
              <div class="flex shrink-0 items-center justify-end sm:pl-1">
                <span
                  class="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#3b7bff] to-[#2457f5] text-white shadow-[0_8px_18px_-4px_rgba(37,99,235,0.48)] transition group-hover:scale-105"
                >
                  <Play class="ml-0.5 h-4 w-4 fill-current" />
                </span>
              </div>
            </RouterLink>

            <!-- 其余最近学习的章节（紧凑毛玻璃条） -->
            <div
              v-if="summary.recentStudyItems.length > 1"
              class="flex flex-wrap items-center gap-2 pt-0.5"
            >
              <RouterLink
                v-for="item in summary.recentStudyItems.slice(1, 3)"
                :key="item.id"
                :to="`/app/lessons/${item.lessonId}`"
                class="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/58 bg-clip-padding px-3 py-1 text-[11px] font-medium text-slate-600 shadow-[0_0_0_0.5px_rgba(29,78,216,0.1)] transition hover:bg-white hover:text-blue-600"
              >
                <span
                  class="h-1.5 w-1.5 shrink-0 rounded-full"
                  :class="item.status === 'completed' ? 'bg-emerald-500' : 'bg-blue-500'"
                />
                <span class="truncate max-w-[200px]">{{ item.lessonTitle }}</span>
              </RouterLink>
            </div>
          </div>
        </div>

        <!-- 右侧：本周学习液态玻璃胶囊柱状图卡片 -->
        <div class="ep-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="text-[16px] font-semibold tracking-[-0.015em] text-slate-900">本周学习</h3>
              <p class="mt-0.5 text-[11.5px] font-medium text-slate-500">
                <template v-if="weeklyTotalMinutes > 0">
                  本周累计
                  <span class="ep-tabular font-semibold text-blue-600">
                    {{ formatMinutes(weeklyTotalMinutes) }}
                  </span>
                </template>
                <template v-else>近 7 天学习活跃分布</template>
              </p>
            </div>
            <RouterLink
              to="/app/analytics"
              class="ep-pill-glass inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold text-slate-600 hover:text-blue-600"
            >
              <span>学习分析</span>
            </RouterLink>
          </div>

          <!-- 7 天圆角轨道 + 渐变液态柱状图（带参考刻度线与悬停读数） -->
          <div class="relative mt-5">
            <!-- 极细背景水平参考辅助线 -->
            <div
              aria-hidden="true"
              class="pointer-events-none absolute inset-x-1 top-6 bottom-6 flex flex-col justify-between"
            >
              <div class="border-t border-dashed border-slate-300/45" />
              <div class="border-t border-dashed border-slate-300/40" />
              <div class="border-t border-slate-300/50" />
            </div>

            <div class="relative z-10 grid h-40 grid-cols-7 items-end gap-2 sm:gap-2.5">
              <div
                v-for="item in summary.weeklyActivity"
                :key="item.dateKey"
                class="group flex h-full flex-col items-center justify-end gap-2"
              >
                <!-- 峰值日常驻柔和胶囊标注，其余活跃日悬停渐显精确时长 -->
                <span
                  class="ep-tabular flex h-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold whitespace-nowrap transition-opacity duration-200"
                  :class="
                    item.minutes > 0 && item.minutes === peakWeeklyMinutes
                      ? 'bg-blue-600/12 text-blue-700 opacity-100'
                      : item.minutes > 0
                        ? 'bg-white/85 text-slate-700 opacity-0 shadow-xs group-hover:opacity-100'
                        : 'opacity-0'
                  "
                >
                  {{ item.minutes > 0 ? formatMinutes(item.minutes) : '' }}
                </span>

                <!-- 冰蓝磨砂轨道容器 + 内部渐变光感柱体 -->
                <div
                  class="flex w-4 flex-1 items-end overflow-hidden rounded-full bg-blue-100/45 p-[2px] shadow-[inset_0_1px_2px_rgba(29,78,216,0.08)] transition-colors duration-200 group-hover:bg-blue-100/70 sm:w-[18px]"
                  :title="`${item.weekdayLabel}：${formatMinutes(item.minutes)}`"
                >
                  <div
                    class="w-full rounded-full transition-all duration-300"
                    :class="
                      item.minutes > 0 && item.minutes === peakWeeklyMinutes
                        ? 'bg-gradient-to-t from-[#2563eb] via-[#3b82f6] to-[#60a5fa] shadow-[0_4px_14px_-2px_rgba(37,99,235,0.45),inset_0_1px_1px_rgba(255,255,255,0.55)]'
                        : item.minutes > 0
                          ? 'bg-gradient-to-t from-[#5898ff] via-[#7eb6ff] to-[#b3d4ff] group-hover:from-[#2563eb] group-hover:via-[#3b82f6] group-hover:to-[#60a5fa]'
                          : 'bg-blue-200/70'
                    "
                    :style="{
                      height:
                        item.minutes > 0
                          ? `${Math.max(20, Math.round((item.minutes / barScaleMax) * 100))}%`
                          : '6px',
                    }"
                  />
                </div>

                <span
                  class="text-[11px] transition-colors"
                  :class="
                    item.minutes > 0 && item.minutes === peakWeeklyMinutes
                      ? 'font-semibold text-slate-800'
                      : 'font-medium text-slate-500 group-hover:text-blue-600'
                  "
                >
                  {{ item.weekdayLabel }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ==================== 4. 底部非对称双栏：快捷入口 + 继续加油 ==================== -->
      <section class="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <!-- 左侧：快捷入口三枚毛玻璃功能按钮 -->
        <div class="ep-card p-5 sm:p-6 lg:col-span-7">
          <h3 class="text-[16px] font-semibold tracking-[-0.015em] text-slate-900">快捷入口</h3>

          <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <RouterLink
              to="/app/courses/create"
              class="group flex items-center gap-3 rounded-2xl bg-white/68 bg-clip-padding px-4 py-3.5 text-[13.5px] font-medium text-slate-800 shadow-[0_0_0_0.5px_rgba(29,78,216,0.1),0_6px_16px_-6px_rgba(37,73,185,0.08)] transition hover:-translate-y-0.5 hover:bg-white/95 hover:text-blue-600"
            >
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-100/95 via-sky-50 to-indigo-100/85 text-blue-600 shadow-[0_4px_10px_-4px_rgba(37,99,235,0.28),inset_0_1px_0.5px_rgba(255,255,255,0.72)] transition group-hover:scale-105"
              >
                <Sparkles class="h-4 w-4 fill-blue-500/20" />
              </span>
              <span class="truncate">生成 AI 课程</span>
            </RouterLink>

            <RouterLink
              to="/app/assistant"
              class="group flex items-center gap-3 rounded-2xl bg-white/68 bg-clip-padding px-4 py-3.5 text-[13.5px] font-medium text-slate-800 shadow-[0_0_0_0.5px_rgba(29,78,216,0.1),0_6px_16px_-6px_rgba(37,73,185,0.08)] transition hover:-translate-y-0.5 hover:bg-white/95 hover:text-blue-600"
            >
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-100/95 via-violet-50 to-blue-100/85 text-indigo-600 shadow-[0_4px_10px_-4px_rgba(79,70,229,0.28),inset_0_1px_0.5px_rgba(255,255,255,0.72)] transition group-hover:scale-105"
              >
                <MessageCircle class="h-4 w-4 fill-indigo-500/20" />
              </span>
              <span class="truncate">向 AI 助教提问</span>
            </RouterLink>

            <RouterLink
              to="/app/quizzes"
              class="group flex items-center gap-3 rounded-2xl bg-white/68 bg-clip-padding px-4 py-3.5 text-[13.5px] font-medium text-slate-800 shadow-[0_0_0_0.5px_rgba(29,78,216,0.1),0_6px_16px_-6px_rgba(37,73,185,0.08)] transition hover:-translate-y-0.5 hover:bg-white/95 hover:text-blue-600"
            >
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-100/95 via-cyan-50 to-blue-100/85 text-sky-600 shadow-[0_4px_10px_-4px_rgba(14,165,233,0.28),inset_0_1px_0.5px_rgba(255,255,255,0.72)] transition group-hover:scale-105"
              >
                <CheckSquare class="h-4 w-4 fill-sky-500/20" />
              </span>
              <span class="truncate">参加章节测验</span>
            </RouterLink>
          </div>
        </div>

        <!-- 右侧：继续加油流光毛玻璃激励卡片 -->
        <RouterLink
          to="/app/analytics"
          class="group relative flex min-h-[136px] flex-col items-center justify-center overflow-hidden rounded-[24px] bg-clip-padding p-6 text-center shadow-[0_0_0_0.5px_rgba(29,78,216,0.12),inset_0_1px_0.5px_rgba(255,255,255,0.58),0_14px_34px_-12px_rgba(29,78,216,0.2)] transition hover:-translate-y-0.5 lg:col-span-5"
        >
          <img
            :src="courseWaveThumb"
            alt=""
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60 transition duration-300 group-hover:scale-105"
          />
          <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#cfe0ff]/72 via-white/62 to-[#d8ddff]/74 backdrop-blur-[10px]"
          />

          <div class="relative z-10 flex flex-col items-center">
            <!-- 立体蓝金学士帽琉璃徽章图标 -->
            <span
              class="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/74 bg-clip-padding shadow-[0_0_0_0.5px_rgba(29,78,216,0.1),inset_0_1px_0.5px_rgba(255,255,255,0.75),0_8px_18px_-6px_rgba(37,99,235,0.24)] transition duration-200 group-hover:scale-105"
            >
              <svg viewBox="0 0 32 32" fill="none" class="h-7 w-7" aria-hidden="true">
                <defs>
                  <linearGradient id="epCapTop" x1="4" y1="8" x2="28" y2="18" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#3b82f6" />
                    <stop offset="55%" stop-color="#2563eb" />
                    <stop offset="100%" stop-color="#4338ca" />
                  </linearGradient>
                  <linearGradient id="epCapBase" x1="9" y1="16" x2="23" y2="25" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#60a5fa" />
                    <stop offset="100%" stop-color="#3730a3" />
                  </linearGradient>
                  <linearGradient id="epTassel" x1="25" y1="14" x2="27" y2="25" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#fde047" />
                    <stop offset="100%" stop-color="#f59e0b" />
                  </linearGradient>
                </defs>
                <!-- 帽檐与底座 -->
                <path
                  d="M9.5 16.8V21.5C9.5 23.2 12.4 24.8 16 24.8C19.6 24.8 22.5 23.2 22.5 21.5V16.8L16 19.6L9.5 16.8Z"
                  fill="url(#epCapBase)"
                />
                <path
                  d="M16 7.5L3.8 12.9C3.2 13.2 3.2 14 3.8 14.3L16 19.7L28.2 14.3C28.8 14 28.8 13.2 28.2 12.9L16 7.5Z"
                  fill="url(#epCapTop)"
                />
                <!-- 顶面镜面高光 -->
                <path
                  d="M16 8.8L7.6 12.6L16 16.3L24.4 12.6L16 8.8Z"
                  fill="#ffffff"
                  fill-opacity="0.18"
                />
                <!-- 金色流苏 -->
                <path
                  d="M25.6 14.8V21.2"
                  stroke="url(#epTassel)"
                  stroke-width="1.9"
                  stroke-linecap="round"
                />
                <circle cx="25.6" cy="22.4" r="1.7" fill="url(#epTassel)" />
                <!-- 顶部金色微星点缀 -->
                <path
                  d="M7 6.5L7.65 8.15L9.3 8.8L7.65 9.45L7 11.1L6.35 9.45L4.7 8.8L6.35 8.15L7 6.5Z"
                  fill="#fbbf24"
                />
              </svg>
            </span>
            <h3 class="mt-2 text-[16px] font-bold tracking-[-0.015em] text-slate-900">继续加油！</h3>
            <p class="mt-0.5 text-xs font-medium text-slate-600">
              {{
                summary.completedLessonCount > 0
                  ? `你正在稳步进步 · 已完成 ${summary.completedLessonCount} 个章节`
                  : '迈出第一步，开启你的首门 AI 课程吧！'
              }}
            </p>
          </div>
        </RouterLink>
      </section>
    </template>
  </div>
</template>
