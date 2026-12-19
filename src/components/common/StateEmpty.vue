<script setup lang="ts">
import { Inbox } from 'lucide-vue-next'
import type { Component } from 'vue'

/**
 * 统一空状态（Empty State）组件
 */
defineProps<{
  title: string
  description: string
  icon?: Component
  actionLabel?: string
}>()

defineEmits<{
  action: []
}>()
</script>

<template>
  <div class="ep-card flex flex-col items-center justify-center px-6 py-12 text-center">
    <div
      class="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 ring-1 ring-slate-200/70"
    >
      <component :is="icon ?? Inbox" class="h-6 w-6" />
    </div>
    <h3 class="mt-4 text-base font-semibold text-slate-900">{{ title }}</h3>
    <p class="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">{{ description }}</p>
    <button
      v-if="actionLabel"
      type="button"
      class="ep-btn-primary mt-5"
      @click="$emit('action')"
    >
      {{ actionLabel }}
    </button>
    <div v-if="$slots.default" class="mt-5">
      <slot />
    </div>
  </div>
</template>
