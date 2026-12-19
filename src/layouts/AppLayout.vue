<script setup lang="ts">
import {
  ArrowRight,
  BarChart2,
  Bell,
  BookOpen,
  Bot,
  ClipboardCheck,
  Home,
  LogOut,
  Menu,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import courseWaveThumb from '@/assets/images/course-wave-thumb.jpg'
import AppLogo from '@/components/common/AppLogo.vue'
import DefaultAvatar from '@/components/common/DefaultAvatar.vue'
import { useLiquidGlass } from '@/composables/useLiquidGlass'
import { fetchAiUsageCount } from '@/services/analytics'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { useUiStore } from '@/stores/ui'
import type { NavItem } from '@/types/navigation'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const toast = useToastStore()
const uiStore = useUiStore()

/**
 * 左侧主导航菜单（严格保持原有 6 个业务路由不变，视觉上与参考图分组一致）
 */
const primaryNavItems: NavItem[] = [
  {
    key: 'dashboard',
    label: '学习概览',
    description: '学习总览与近期进度',
    to: '/app/dashboard',
    icon: Home,
  },
  {
    key: 'courses',
    label: '我的课程',
    description: '管理课程与 AI 生成课程',
    to: '/app/courses',
    icon: BookOpen,
  },
  {
    key: 'assistant',
    label: 'AI 助教',
    description: 'AI 智能助教答疑对话',
    to: '/app/assistant',
    icon: Bot,
  },
  {
    key: 'quizzes',
    label: '智能测验',
    description: '章节测验与错题回顾',
    to: '/app/quizzes',
    icon: ClipboardCheck,
  },
  {
    key: 'analytics',
    label: '学习分析',
    description: '学习趋势与数据统计',
    to: '/app/analytics',
    icon: BarChart2,
  },
]

const settingsNavItem: NavItem = {
  key: 'settings',
  label: '个人设置',
  description: '个人资料与偏好设置',
  to: '/app/settings',
  icon: Settings,
}

const allNavItems: NavItem[] = [...primaryNavItems, settingsNavItem]

/** 顶部快捷搜索可跳转的全部应用页面 */
const quickJumpItems = [
  ...allNavItems.map((item) => ({
    label: item.label,
    description: item.description,
    to: item.to,
  })),
  {
    label: 'AI 课程工坊',
    description: '输入主题，由 AI 生成结构化课程',
    to: '/app/courses/create',
  },
]

const isDashboard = computed(() => route.name === 'dashboard')
const pageTitle = computed(() => route.meta.title ?? 'EduPilot')
const pageSubtitle = computed(() => route.meta.subtitle ?? '')
const activeNavKey = computed(() => route.meta.navKey)

/** 右上角菜单与通知浮层开关 + 真实 AI 调用计数 */
const userMenuOpen = ref(false)
const notifyOpen = ref(false)
const userMenuRef = ref<HTMLElement | null>(null)
const notifyRef = ref<HTMLElement | null>(null)
const sidebarRef = ref<HTMLElement | null>(null)

/** 侧边栏液态玻璃边缘折射 */
useLiquidGlass(sidebarRef, { radius: 28, bezel: 14, strength: 28, shine: false })
const headerAvatarError = ref(false)
const aiUsageCount = ref<number | null>(null)

let usageReqSeq = 0

async function refreshAiUsageCount() {
  const seq = ++usageReqSeq
  if (!authStore.isAuthenticated) {
    aiUsageCount.value = null
    return
  }
  const count = await fetchAiUsageCount()
  if (seq === usageReqSeq) {
    aiUsageCount.value = count
  }
}

watch(
  () => authStore.avatarUrl,
  () => {
    headerAvatarError.value = false
  },
)

async function handleSignOut() {
  userMenuOpen.value = false
  try {
    await authStore.logout()
    toast.info('已退出登录')
    await router.replace('/login')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '退出失败，请重试')
  }
}

/** 快捷搜索关键字与过滤结果 */
const searchQuery = ref('')
const filteredJumpItems = computed(() => {
  const keyword = searchQuery.value.trim().toLowerCase()
  if (!keyword) return quickJumpItems
  return quickJumpItems.filter(
    (item) =>
      item.label.toLowerCase().includes(keyword) ||
      item.description.toLowerCase().includes(keyword) ||
      item.to.toLowerCase().includes(keyword),
  )
})

function navigateAndClose(path: string) {
  uiStore.closeMobileSidebar()
  uiStore.closeSearchModal()
  userMenuOpen.value = false
  notifyOpen.value = false
  searchQuery.value = ''
  if (route.path !== path) {
    router.push(path)
  }
}

watch(
  () => route.fullPath,
  () => {
    uiStore.closeMobileSidebar()
    userMenuOpen.value = false
    notifyOpen.value = false
    void refreshAiUsageCount()
  },
)

function handleDocumentClick(event: MouseEvent) {
  const target = event.target as Node
  if (userMenuRef.value && !userMenuRef.value.contains(target)) {
    userMenuOpen.value = false
  }
  if (notifyRef.value && !notifyRef.value.contains(target)) {
    notifyOpen.value = false
  }
}

function handleKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (uiStore.searchModalOpen) {
      uiStore.closeSearchModal()
    } else {
      uiStore.openSearchModal()
    }
  } else if (event.key === 'Escape') {
    uiStore.closeSearchModal()
    userMenuOpen.value = false
    notifyOpen.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
  document.addEventListener('keydown', handleKeydown)
  void refreshAiUsageCount()
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="relative min-h-screen text-[var(--ep-text-primary)]">
    <!-- ==================== 全局丰富蔚蓝景深氛围背景层（为 Liquid Glass 提供真实光学折射源） ==================== -->
    <div aria-hidden="true" class="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <!-- 左侧悬浮侧边栏后方的饱和蓝紫流光球，让侧边栏毛玻璃产生通透折射 -->
      <div
        class="ep-ambient-orb absolute -top-24 -left-20 h-[440px] w-[440px] rounded-full bg-gradient-to-br from-[#60a5fa]/45 via-[#3b82f6]/32 to-[#818cf8]/28 blur-3xl"
      />
      <div
        class="ep-ambient-orb-delayed absolute top-[38%] -left-16 h-[380px] w-[380px] rounded-full bg-gradient-to-tr from-[#4f7cff]/35 via-[#60a5fa]/28 to-[#a5b4fc]/24 blur-3xl"
      />
      <div
        class="ep-ambient-orb absolute -bottom-28 left-[10%] h-[360px] w-[420px] rounded-full bg-gradient-to-tr from-[#38bdf8]/32 via-[#60a5fa]/26 to-transparent blur-3xl"
      />
      <!-- 右侧与顶部呼应的柔和钴蓝/淡紫光束与流光波浪 -->
      <div
        class="ep-ambient-orb-delayed absolute -top-28 right-[4%] h-[420px] w-[480px] rounded-full bg-gradient-to-bl from-[#6366f1]/30 via-[#60a5fa]/34 to-transparent blur-3xl"
      />
      <div
        class="ep-ambient-orb absolute right-[-6%] bottom-[-10%] h-[440px] w-[480px] rounded-full bg-gradient-to-tl from-[#3b82f6]/30 via-[#93c5fd]/26 to-transparent blur-3xl"
      />
      <!-- 底层极轻柔的流动蓝色丝绸纹理，提升整体画面丰富度而不喧宾夺主 -->
      <img
        :src="courseWaveThumb"
        alt=""
        class="absolute -right-24 bottom-0 h-[55vh] w-[55vw] max-w-[820px] object-cover opacity-[0.14] mix-blend-multiply blur-[1px]"
      />
    </div>

    <!-- ==================== 桌面端悬浮 Liquid Glass 导航层（Apple HIG Floating Sidebar） ==================== -->
    <aside
      ref="sidebarRef"
      class="ep-sidebar-glass fixed inset-y-3 left-3 z-30 hidden w-[236px] flex-col overflow-hidden rounded-[28px] lg:flex"
    >

      <!-- 品牌 Logo -->
      <div class="relative z-10 flex h-[68px] items-center px-5">
        <RouterLink to="/app/dashboard" class="block focus:outline-none">
          <AppLogo />
        </RouterLink>
      </div>

      <!-- 主导航菜单（同心圆角 + 精致内嵌发光指示条，边缘无裁切碰撞） -->
      <nav class="relative z-10 flex-1 overflow-y-auto px-3 py-2" aria-label="主导航">
        <div class="space-y-1.5">
          <RouterLink
            v-for="item in primaryNavItems"
            :key="item.key"
            :to="item.to"
            class="group relative flex items-center gap-3 rounded-[16px] py-2.5 pr-3.5 pl-4 text-[14px] font-medium transition-all duration-200"
            :class="activeNavKey === item.key ? 'ep-nav-active' : 'ep-nav-idle'"
          >
            <!-- 内嵌式精致皇家蓝发光小竖条 -->
            <span
              v-if="activeNavKey === item.key"
              class="absolute top-1/2 left-1.5 h-4 w-[3px] -translate-y-1/2 rounded-full bg-gradient-to-b from-sky-400 via-blue-600 to-indigo-600 shadow-[0_0_8px_rgba(37,99,235,0.65)]"
            />
            <component
              :is="item.icon"
              class="h-[18px] w-[18px] shrink-0 transition-colors"
              :class="
                activeNavKey === item.key
                  ? 'text-blue-600'
                  : 'text-slate-600 group-hover:text-slate-900'
              "
            />
            <span class="truncate">{{ item.label }}</span>
          </RouterLink>
        </div>

        <!-- 玻璃细线分组后展示个人设置 -->
        <div class="mt-6 border-t border-white/50 pt-4">
          <RouterLink
            :to="settingsNavItem.to"
            class="group relative flex items-center gap-3 rounded-[16px] py-2.5 pr-3.5 pl-4 text-[14px] font-medium transition-all duration-200"
            :class="activeNavKey === settingsNavItem.key ? 'ep-nav-active' : 'ep-nav-idle'"
          >
            <span
              v-if="activeNavKey === settingsNavItem.key"
              class="absolute top-1/2 left-1.5 h-4 w-[3px] -translate-y-1/2 rounded-full bg-gradient-to-b from-sky-400 via-blue-600 to-indigo-600 shadow-[0_0_8px_rgba(37,99,235,0.65)]"
            />
            <component
              :is="settingsNavItem.icon"
              class="h-[18px] w-[18px] shrink-0 transition-colors"
              :class="
                activeNavKey === settingsNavItem.key
                  ? 'text-blue-600'
                  : 'text-slate-600 group-hover:text-slate-900'
              "
            />
            <span>{{ settingsNavItem.label }}</span>
          </RouterLink>
        </div>
      </nav>

      <!-- 底部同心圆角高通透流光小卡片 -->
      <div class="relative z-10 p-3.5">
        <RouterLink
          to="/app/courses/create"
          class="group relative block overflow-hidden rounded-[20px] bg-gradient-to-br from-white/78 via-[#edf4ff]/72 to-[#d3e4ff]/84 bg-clip-padding p-3.5 [transform:translateZ(0)] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.7),inset_0_-0.5px_0.5px_rgba(29,78,216,0.06),0_0_0_0.5px_rgba(29,78,216,0.12),0_10px_24px_-12px_rgba(29,78,216,0.22)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.8),inset_0_-0.5px_0.5px_rgba(29,78,216,0.06),0_0_0_0.5px_rgba(29,78,216,0.16),0_14px_30px_-12px_rgba(29,78,216,0.3)]"
        >
          <!-- 内部柔光弥散光晕 -->
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -right-7 -bottom-8 h-28 w-28 rounded-full bg-gradient-to-tl from-[#2563eb]/32 via-[#60a5fa]/28 to-transparent blur-2xl transition duration-300 group-hover:scale-110"
          />
          <div
            aria-hidden="true"
            class="pointer-events-none absolute top-2 left-2 h-16 w-16 rounded-full bg-white/45 blur-xl"
          />
          <!-- 细腻矢量液态流光波纹装饰 -->
          <svg
            aria-hidden="true"
            viewBox="0 0 220 110"
            fill="none"
            class="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full opacity-75 transition duration-300 group-hover:scale-[1.03]"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="epSidebarWaveA" x1="0" y1="0" x2="220" y2="110" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#93c5fd" stop-opacity="0.12" />
                <stop offset="55%" stop-color="#3b82f6" stop-opacity="0.28" />
                <stop offset="100%" stop-color="#6366f1" stop-opacity="0.34" />
              </linearGradient>
              <linearGradient id="epSidebarWaveStroke" x1="0" y1="70" x2="220" y2="20" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0.15" />
                <stop offset="50%" stop-color="#ffffff" stop-opacity="0.88" />
                <stop offset="100%" stop-color="#93c5fd" stop-opacity="0.55" />
              </linearGradient>
            </defs>
            <path
              d="M0 78C38 62 72 96 116 74C154 55 182 30 220 42V110H0V78Z"
              fill="url(#epSidebarWaveA)"
            />
            <path
              d="M0 78C38 62 72 96 116 74C154 55 182 30 220 42"
              stroke="url(#epSidebarWaveStroke)"
              stroke-width="1.25"
            />
            <path
              d="M0 94C46 84 86 104 134 86C168 73 194 56 220 62"
              stroke="#ffffff"
              stroke-opacity="0.55"
              stroke-width="1"
            />
          </svg>

          <div class="relative z-10">
            <!-- 顶行：发光蓝晶图标 + 轻量标签 -->
            <div class="flex items-center justify-between gap-2">
              <span
                class="flex h-8 w-8 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#438bff] via-[#2563eb] to-[#4f46e5] text-white shadow-[0_6px_14px_-3px_rgba(37,99,235,0.52),inset_0_1px_0_rgba(255,255,255,0.48)] transition duration-200 group-hover:scale-105"
              >
                <Sparkles class="h-4 w-4" />
              </span>
              <span
                class="rounded-full bg-white/65 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-blue-600 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.8),0_0_0_0.5px_rgba(29,78,216,0.12)]"
              >
                AI 工坊
              </span>
            </div>

            <!-- 标题与副文案 -->
            <p class="mt-2.5 text-[13px] font-bold tracking-tight text-slate-900">智能学习</p>
            <p class="mt-0.5 text-[11px] leading-snug text-slate-600">与 AI 共同高效成长</p>

            <!-- 底部通透毛玻璃行动胶囊 -->
            <div
              class="mt-3 flex items-center justify-between rounded-xl bg-white/76 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.85),0_0_0_0.5px_rgba(29,78,216,0.12),0_4px_12px_-4px_rgba(29,78,216,0.14)] transition duration-200 group-hover:bg-white group-hover:text-blue-600"
            >
              <span>生成专属课程</span>
              <ArrowRight class="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </div>
          </div>
        </RouterLink>
      </div>
    </aside>

    <!-- ==================== 移动端抽屉侧边栏 ==================== -->
    <Transition
      enter-active-class="transition-opacity duration-200"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-200"
      leave-to-class="opacity-0"
    >
      <div
        v-if="uiStore.mobileSidebarOpen"
        class="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-xs lg:hidden"
        @click="uiStore.closeMobileSidebar()"
      />
    </Transition>

    <Transition
      enter-active-class="transition-transform duration-200 ease-out"
      enter-from-class="-translate-x-full"
      leave-active-class="transition-transform duration-200 ease-in"
      leave-to-class="-translate-x-full"
    >
      <aside
        v-if="uiStore.mobileSidebarOpen"
        class="ep-sidebar-glass ep-sidebar-glass--drawer fixed inset-y-0 left-0 z-50 flex w-72 max-w-[82vw] flex-col bg-white/90 shadow-2xl lg:hidden"
      >
        <div class="flex h-[var(--ep-topbar-height)] items-center justify-between px-5">
          <AppLogo />
          <button
            type="button"
            class="rounded-full p-1.5 text-slate-500 hover:bg-white hover:text-slate-800"
            aria-label="关闭导航菜单"
            @click="uiStore.closeMobileSidebar()"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <nav class="flex-1 space-y-1.5 overflow-y-auto px-3.5 py-3" aria-label="移动端导航">
          <RouterLink
            v-for="item in allNavItems"
            :key="item.key"
            :to="item.to"
            class="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium transition-colors"
            :class="
              activeNavKey === item.key
                ? 'bg-[#e3edff]/90 text-blue-600'
                : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
            "
            @click="uiStore.closeMobileSidebar()"
          >
            <component :is="item.icon" class="h-[18px] w-[18px] shrink-0" />
            <span>{{ item.label }}</span>
          </RouterLink>
        </nav>

        <div class="p-4">
          <RouterLink
            to="/app/courses/create"
            class="ep-btn-primary w-full !py-2.5 text-xs"
            @click="uiStore.closeMobileSidebar()"
          >
            <Sparkles class="h-3.5 w-3.5" />
            <span>生成 AI 课程</span>
          </RouterLink>
        </div>
      </aside>
    </Transition>

    <!-- ==================== 右侧主工作区 ==================== -->
    <div class="flex min-h-screen flex-col lg:pl-[var(--ep-sidebar-width)]">
      <!-- 顶部液态毛玻璃胶囊工具栏 -->
      <header
        class="ep-topbar-glass sticky top-0 z-20 flex h-[var(--ep-topbar-height)] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8"
      >
        <!-- 左侧：移动端菜单按钮 + 胶囊搜索框（参考图核心特征） -->
        <div class="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            class="ep-pill-glass inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-600 lg:hidden"
            aria-label="打开导航菜单"
            @click="uiStore.openMobileSidebar()"
          >
            <Menu class="h-4 w-4" />
          </button>

          <!-- 胶囊形全局搜索入口 -->
          <button
            type="button"
            class="ep-pill-glass flex h-10 w-full max-w-[300px] items-center justify-between gap-2 rounded-full px-4 text-xs text-slate-500"
            @click="uiStore.openSearchModal()"
          >
            <span class="flex min-w-0 items-center gap-2">
              <Search class="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span class="truncate">搜索课程、功能或页面...</span>
            </span>
            <kbd class="hidden shrink-0 font-sans text-[11px] font-medium text-slate-400 sm:inline">
              ⌘K
            </kbd>
          </button>

          <!-- 非 Overview 子页面显示当前页面标题标识，保持清晰定位 -->
          <div v-if="!isDashboard" class="hidden min-w-0 items-center gap-2 pl-2 md:flex">
            <span class="h-4 w-px bg-slate-300/60" />
            <div class="min-w-0">
              <h1 class="truncate text-sm font-semibold text-slate-800">{{ pageTitle }}</h1>
              <p v-if="pageSubtitle" class="truncate text-[11px] text-slate-500">
                {{ pageSubtitle }}
              </p>
            </div>
          </div>
        </div>

        <!-- 右侧：火焰 AI 用量胶囊 + 圆形铃铛按钮 + 圆形默认头像 -->
        <div class="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <!-- 火焰状态胶囊（真实 ai_usage_logs 调用次数） -->
          <RouterLink
            to="/app/analytics"
            title="点击查看完整 AI 使用记录与学习分析"
            class="ep-pill-glass hidden h-10 items-center gap-2 rounded-full px-3.5 text-xs font-semibold tracking-[-0.01em] text-slate-700 sm:inline-flex"
          >
            <!-- 立体琉璃渐变火焰图标 -->
            <svg
              viewBox="0 0 24 24"
              fill="none"
              class="h-[18px] w-[18px] shrink-0 drop-shadow-[0_2px_4px_rgba(249,115,22,0.32)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="epFlameOuter" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stop-color="#fb923c" />
                  <stop offset="52%" stop-color="#f97316" />
                  <stop offset="100%" stop-color="#ea580c" />
                </linearGradient>
                <linearGradient id="epFlameInner" x1="12" y1="10" x2="12" y2="21" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stop-color="#fef08a" />
                  <stop offset="100%" stop-color="#facc15" />
                </linearGradient>
              </defs>
              <path
                d="M12.7 2.4C12.5 5.4 10.6 7.4 9.1 9.1C7.4 10.9 6 12.6 6 15.1C6 18.6 8.7 21.5 12.2 21.5C15.9 21.5 18.5 18.7 18.5 15.2C18.5 12.2 16.9 9.7 15.5 8.1C15.3 9.5 14.5 10.4 13.7 10.8C14.7 8.1 14.4 4.7 12.7 2.4Z"
                fill="url(#epFlameOuter)"
              />
              <path
                d="M12.2 12.1C11.1 13.5 9.8 14.7 9.8 16.5C9.8 18.1 10.9 19.4 12.3 19.4C13.8 19.4 14.9 18.2 14.9 16.6C14.9 15.1 13.8 13.9 12.2 12.1Z"
                fill="url(#epFlameInner)"
              />
            </svg>
            <span class="ep-tabular">AI 调用 {{ aiUsageCount ?? 0 }} 次</span>
          </RouterLink>

          <!-- 圆形通知/快捷动态按钮 -->
          <div ref="notifyRef" class="relative">
            <button
              type="button"
              class="ep-pill-glass flex h-10 w-10 items-center justify-center rounded-full text-slate-600"
              aria-label="学习快捷通知"
              @click="notifyOpen = !notifyOpen"
            >
              <Bell class="h-[18px] w-[18px]" />
            </button>

            <Transition
              enter-active-class="transition duration-120 ease-out"
              enter-from-class="opacity-0 scale-95"
              leave-active-class="transition duration-100 ease-in"
              leave-to-class="opacity-0 scale-95"
            >
              <div
                v-if="notifyOpen"
                class="ep-card absolute right-0 mt-2.5 w-72 origin-top-right !bg-white/92 p-3 shadow-xl"
              >
                <div class="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span class="text-xs font-semibold text-slate-900">学习工作台状态</span>
                  <span class="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-600">
                    实时同步
                  </span>
                </div>
                <div class="mt-2.5 space-y-2 text-xs">
                  <button
                    type="button"
                    class="flex w-full items-center justify-between rounded-xl bg-slate-50/90 px-3 py-2 text-left transition hover:bg-blue-50/70"
                    @click="navigateAndClose('/app/analytics')"
                  >
                    <span class="text-slate-600">累计 AI 调用记录</span>
                    <span class="ep-tabular font-semibold text-blue-600">{{ aiUsageCount ?? 0 }} 次</span>
                  </button>
                  <button
                    type="button"
                    class="flex w-full items-center justify-between rounded-xl bg-slate-50/90 px-3 py-2 text-left transition hover:bg-blue-50/70"
                    @click="navigateAndClose('/app/quizzes')"
                  >
                    <span class="text-slate-600">查看测验与错题本</span>
                    <span class="font-semibold text-slate-700">前往</span>
                  </button>
                  <button
                    type="button"
                    class="flex w-full items-center justify-between rounded-xl bg-slate-50/90 px-3 py-2 text-left transition hover:bg-blue-50/70"
                    @click="navigateAndClose('/app/courses/create')"
                  >
                    <span class="text-slate-600">AI 课程工坊</span>
                    <span class="font-semibold text-slate-700">创建</span>
                  </button>
                </div>
              </div>
            </Transition>
          </div>

          <!-- 右上角圆形默认头像与个人菜单 -->
          <div ref="userMenuRef" class="relative">
            <button
              type="button"
              aria-label="打开个人菜单"
              class="ep-pill-glass flex h-10 w-10 items-center justify-center rounded-full p-[3px]"
              @click="userMenuOpen = !userMenuOpen"
            >
              <span
                class="flex h-full w-full items-center justify-center overflow-hidden rounded-full shadow-[0_2px_8px_-2px_rgba(37,99,235,0.38)]"
              >
                <img
                  v-if="authStore.avatarUrl && !headerAvatarError"
                  :src="authStore.avatarUrl"
                  alt="用户头像"
                  class="h-full w-full object-cover"
                  @error="headerAvatarError = true"
                />
                <DefaultAvatar v-else />
              </span>
            </button>

            <Transition
              enter-active-class="transition duration-120 ease-out"
              enter-from-class="opacity-0 scale-95"
              leave-active-class="transition duration-100 ease-in"
              leave-to-class="opacity-0 scale-95"
            >
              <div
                v-if="userMenuOpen"
                class="ep-card absolute right-0 mt-2.5 w-56 origin-top-right !bg-white/95 p-1.5 shadow-xl"
              >
                <div class="border-b border-slate-100 px-3 py-2">
                  <p class="truncate text-xs font-semibold text-slate-900">
                    {{ authStore.displayName }}
                  </p>
                  <p class="mt-0.5 truncate text-[11px] text-slate-500">
                    {{ authStore.email }}
                  </p>
                </div>

                <div class="py-1">
                  <button
                    type="button"
                    class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-blue-50/70"
                    @click="navigateAndClose('/app/settings')"
                  >
                    <Settings class="h-3.5 w-3.5 text-slate-400" />
                    <span>个人资料与设置</span>
                  </button>
                  <button
                    type="button"
                    class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                    @click="handleSignOut"
                  >
                    <LogOut class="h-3.5 w-3.5 text-red-500" />
                    <span>退出登录</span>
                  </button>
                </div>
              </div>
            </Transition>
          </div>
        </div>
      </header>

      <!-- 主内容区域 -->
      <main class="flex-1 px-4 pt-4 pb-10 sm:px-6 lg:px-8">
        <div class="mx-auto w-full max-w-[1240px]">
          <RouterView v-slot="{ Component, route: currentRoute }">
            <Transition name="ep-page" mode="out-in">
              <component :is="Component" :key="currentRoute.fullPath" />
            </Transition>
          </RouterView>
        </div>
      </main>
    </div>

    <!-- ==================== 顶部快捷搜索弹窗 ==================== -->
    <Transition
      enter-active-class="transition-opacity duration-150"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-120"
      leave-to-class="opacity-0"
    >
      <div
        v-if="uiStore.searchModalOpen"
        class="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/25 px-4 pt-20 backdrop-blur-xs"
        @click.self="uiStore.closeSearchModal()"
      >
        <div class="ep-card w-full max-w-lg overflow-hidden !bg-white/95 shadow-2xl">
          <div class="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3.5">
            <Search class="h-4 w-4 text-blue-500" />
            <input
              v-model="searchQuery"
              type="text"
              autofocus
              placeholder="输入页面名称或关键词快速跳转（如 课程、助教、测验）..."
              class="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              class="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="关闭搜索"
              @click="uiStore.closeSearchModal()"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          <div class="max-h-80 overflow-y-auto p-2">
            <p
              v-if="filteredJumpItems.length === 0"
              class="py-8 text-center text-xs text-slate-500"
            >
              未找到匹配的页面路由
            </p>
            <button
              v-for="item in filteredJumpItems"
              :key="item.to"
              type="button"
              class="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition hover:bg-blue-50/70"
              @click="navigateAndClose(item.to)"
            >
              <div>
                <p class="text-sm font-medium text-slate-900">{{ item.label }}</p>
                <p class="text-xs text-slate-500">{{ item.description }}</p>
              </div>
              <code class="rounded-lg bg-slate-100/90 px-2 py-0.5 font-mono text-[11px] text-slate-500">
                {{ item.to }}
              </code>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
