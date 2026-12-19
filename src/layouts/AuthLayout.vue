<script setup lang="ts">
import AppLogo from '@/components/common/AppLogo.vue'
import { useAuthStore } from '@/stores/auth'

/**
 * 公开认证页面布局（沿用统一浅冰蓝 Liquid Glass 氛围画布）
 */
const authStore = useAuthStore()
</script>

<template>
  <div class="relative flex min-h-screen flex-col overflow-hidden">
    <!-- 认证页蔚蓝氛围光球（与主工作台保持一致的 Liquid Glass 折射景深） -->
    <div aria-hidden="true" class="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        class="ep-ambient-orb absolute -top-24 -left-24 h-[440px] w-[440px] rounded-full bg-gradient-to-br from-[#60a5fa]/42 via-[#3b82f6]/28 to-transparent blur-3xl"
      />
      <div
        class="ep-ambient-orb-delayed absolute -right-20 bottom-[-10%] h-[460px] w-[460px] rounded-full bg-gradient-to-tl from-[#6366f1]/34 via-[#60a5fa]/32 to-transparent blur-3xl"
      />
    </div>
    <!-- 顶部极简导航 -->
    <header class="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6">
      <RouterLink to="/login" class="focus:outline-none">
        <AppLogo show-subtitle />
      </RouterLink>
      <RouterLink
        v-if="authStore.isAuthenticated"
        to="/app/dashboard"
        class="ep-pill-glass inline-flex items-center rounded-full px-3.5 py-1.5 text-xs font-medium text-blue-600"
      >
        <span>进入学习工作台</span>
      </RouterLink>
      <span
        v-else
        class="ep-pill-glass rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-500"
      >
        AI 智能学习伴侣
      </span>
    </header>

    <!-- 居中毛玻璃卡片容器 -->
    <main class="flex flex-1 items-center justify-center px-4 py-8">
      <div class="w-full max-w-md">
        <RouterView v-slot="{ Component, route }">
          <Transition name="ep-page" mode="out-in">
            <component :is="Component" :key="route.fullPath" />
          </Transition>
        </RouterView>
      </div>
    </main>

    <footer class="py-5 text-center text-xs text-slate-400">
      EduPilot · 智能学习，与 AI 共同成长
    </footer>
  </div>
</template>
