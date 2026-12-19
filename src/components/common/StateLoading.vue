<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'

/**
 * 统一加载状态（Loading State）组件
 */
defineProps<{
  label?: string
  hint?: string
}>()
</script>

<template>
  <div class="ep-card flex flex-col items-center justify-center px-6 py-12 text-center">
    <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
      <Loader2 class="h-5 w-5 animate-spin" />
    </div>
    <p class="mt-3.5 text-sm font-medium text-slate-900">{{ label ?? '正在加载数据...' }}</p>
    <p v-if="hint" class="mt-1 text-xs text-slate-500">{{ hint }}</p>
  </div>
</template>
