<script setup lang="ts">
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-vue-next'
import { useToastStore, type ToastType } from '@/stores/toast'

const toastStore = useToastStore()

const styleMap: Record<ToastType, { box: string; iconColor: string }> = {
  success: {
    box: 'border-emerald-200 bg-white text-slate-800',
    iconColor: 'text-emerald-600',
  },
  error: {
    box: 'border-red-200 bg-white text-slate-800',
    iconColor: 'text-red-600',
  },
  warning: {
    box: 'border-amber-200 bg-white text-slate-800',
    iconColor: 'text-amber-600',
  },
  info: {
    box: 'border-indigo-200 bg-white text-slate-800',
    iconColor: 'text-indigo-600',
  },
}

const iconMap = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: TriangleAlert,
  info: Info,
}
</script>

<template>
  <div
    class="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-full max-w-sm flex-col gap-2 sm:right-6 sm:bottom-6"
    aria-live="polite"
  >
    <TransitionGroup
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-2 opacity-0"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="translate-y-1 opacity-0"
    >
      <div
        v-for="item in toastStore.items"
        :key="item.id"
        class="pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-lg"
        :class="styleMap[item.type].box"
      >
        <component
          :is="iconMap[item.type]"
          class="mt-0.5 h-4 w-4 shrink-0"
          :class="styleMap[item.type].iconColor"
        />
        <p class="flex-1 text-sm leading-snug">{{ item.message }}</p>
        <button
          type="button"
          class="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="关闭提示"
          @click="toastStore.dismiss(item.id)"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
