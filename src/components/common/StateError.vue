<script setup lang="ts">
import { AlertTriangle, RotateCcw } from 'lucide-vue-next'

/**
 * 统一错误状态（Error State）组件，支持点击重试
 */
defineProps<{
  title?: string
  message: string
  retryLabel?: string
}>()

defineEmits<{
  retry: []
}>()
</script>

<template>
  <div class="rounded-2xl border border-red-200 bg-red-50/60 p-6 text-center">
    <div class="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-red-600">
      <AlertTriangle class="h-5 w-5" />
    </div>
    <h3 class="mt-3 text-sm font-semibold text-red-900">{{ title ?? '请求出现异常' }}</h3>
    <p class="mt-1 text-xs leading-relaxed text-red-700">{{ message }}</p>
    <button
      type="button"
      class="ep-btn-secondary mt-4 !border-red-200 !text-red-700 hover:!bg-red-50"
      @click="$emit('retry')"
    >
      <RotateCcw class="h-3.5 w-3.5" />
      <span>{{ retryLabel ?? '重新尝试' }}</span>
    </button>
  </div>
</template>
