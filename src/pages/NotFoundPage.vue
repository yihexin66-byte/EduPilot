<script setup lang="ts">
import { ArrowLeft, Compass } from 'lucide-vue-next'

/**
 * 404 兜底页面
 */
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-[var(--ep-bg-canvas)] px-4">
    <div class="ep-card w-full max-w-md p-8 text-center">
      <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
        <Compass class="h-6 w-6" />
      </div>
      <p class="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-indigo-600">
        404 Not Found
      </p>
      <h1 class="mt-1.5 text-xl font-semibold text-slate-900">页面不存在</h1>
      <p class="mt-2 text-sm text-slate-500">
        你访问的路径未在 EduPilot 路由表中找到，请返回学习工作台继续浏览。
      </p>
      <RouterLink to="/app/dashboard" class="ep-btn-primary mt-6">
        <ArrowLeft class="h-4 w-4" />
        <span>返回学习概览</span>
      </RouterLink>
    </div>
  </div>
</template>
