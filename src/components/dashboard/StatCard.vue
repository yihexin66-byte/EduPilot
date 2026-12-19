<script setup lang="ts">
import type { Component } from 'vue'
import { computed } from 'vue'

/**
 * Dashboard 核心指标毛玻璃卡片组件
 * 复刻参考图：柔和粉彩图标底块 + 粗体核心数据 + 绿色辅助标注 + 右下角流线波形面积曲线
 */
const props = defineProps<{
  label: string
  value: string | number
  subtext: string
  icon: Component
  tone?: 'indigo' | 'navy' | 'emerald' | 'amber'
}>()

const uid = Math.random().toString(36).slice(2, 8)

const palette = computed(() => {
  switch (props.tone) {
    case 'emerald':
      return {
        iconBg:
          'bg-gradient-to-br from-emerald-100/95 via-emerald-50/90 to-teal-100/80 text-emerald-600 shadow-[0_6px_14px_-6px_rgba(16,185,129,0.28),inset_0_1px_1px_rgba(255,255,255,0.85)]',
        stroke: '#34d399',
        gradStart: 'rgba(52, 211, 153, 0.24)',
        gradEnd: 'rgba(52, 211, 153, 0.01)',
        wavePath: 'M0,42 C24,44 38,34 58,34 C76,34 86,20 106,18 C122,16 132,24 148,20',
      }
    case 'navy':
      return {
        iconBg:
          'bg-gradient-to-br from-violet-100/95 via-indigo-50/90 to-purple-100/80 text-violet-600 shadow-[0_6px_14px_-6px_rgba(139,92,246,0.28),inset_0_1px_1px_rgba(255,255,255,0.85)]',
        stroke: '#8b5cf6',
        gradStart: 'rgba(139, 92, 246, 0.22)',
        gradEnd: 'rgba(139, 92, 246, 0.01)',
        wavePath: 'M0,44 C26,40 42,28 64,28 C82,28 96,12 116,14 C130,16 138,24 148,22',
      }
    case 'amber':
      return {
        iconBg:
          'bg-gradient-to-br from-amber-100/95 via-yellow-50/90 to-orange-100/80 text-amber-500 shadow-[0_6px_14px_-6px_rgba(245,158,11,0.28),inset_0_1px_1px_rgba(255,255,255,0.85)]',
        stroke: '#f59e0b',
        gradStart: 'rgba(245, 158, 11, 0.22)',
        gradEnd: 'rgba(245, 158, 11, 0.01)',
        wavePath: 'M0,44 C28,42 44,36 66,30 C86,24 102,22 120,14 C134,8 142,10 148,8',
      }
    case 'indigo':
    default:
      return {
        iconBg:
          'bg-gradient-to-br from-blue-100/95 via-sky-50/90 to-indigo-100/80 text-blue-600 shadow-[0_6px_14px_-6px_rgba(59,130,246,0.28),inset_0_1px_1px_rgba(255,255,255,0.85)]',
        stroke: '#3b82f6',
        gradStart: 'rgba(59, 130, 246, 0.22)',
        gradEnd: 'rgba(59, 130, 246, 0.01)',
        wavePath: 'M0,42 C22,38 38,38 56,28 C76,18 92,26 112,18 C128,12 138,10 148,12',
      }
  }
})
</script>

<template>
  <div class="ep-card ep-card-hover relative overflow-hidden p-5">
    <div class="relative z-10 flex items-center gap-3.5">
      <!-- 柔和毛玻璃琉璃图标容器 -->
      <div
        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-clip-padding"
        :class="palette.iconBg"
      >
        <component :is="icon" class="h-5 w-5" :stroke-width="2" />
      </div>

      <div class="min-w-0 flex-1">
        <p class="truncate text-[12.5px] font-medium tracking-[0.005em] text-slate-500">{{ label }}</p>
        <div class="mt-1 flex items-baseline gap-2">
          <p class="ep-tabular text-[26px] font-bold leading-none tracking-[-0.03em] text-slate-900">
            {{ value }}
          </p>
        </div>
        <p class="mt-1.5 truncate text-[11.5px] font-medium text-emerald-600/90">
          {{ subtext }}
        </p>
      </div>
    </div>

    <!-- 右下角柔彩波形装饰曲线（纯视觉还原参考图质感） -->
    <svg
      class="pointer-events-none absolute right-0 bottom-0 h-14 w-36 opacity-80"
      viewBox="0 0 148 52"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="`epWave-${uid}`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="palette.gradStart" />
          <stop offset="100%" :stop-color="palette.gradEnd" />
        </linearGradient>
      </defs>
      <path :d="`${palette.wavePath} L148,52 L0,52 Z`" :fill="`url(#epWave-${uid})`" />
      <path
        :d="palette.wavePath"
        fill="none"
        :stroke="palette.stroke"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-opacity="0.55"
      />
    </svg>
  </div>
</template>
