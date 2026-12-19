<script setup lang="ts">
/**
 * EduPilot 品牌标识组件
 * 精确还原用户上传的 3D 折叠蓝紫丝带“e”字图形徽标 + 现代深蓝字标
 */
defineProps<{
  /** 是否显示中文副标题（用于登录/注册等独立页面） */
  showSubtitle?: boolean
}>()
</script>

<template>
  <div class="flex items-center gap-2.5 select-none">
    <!-- 还原折叠蓝紫流光“e”丝带徽标 -->
    <div class="relative flex h-9 w-9 shrink-0 items-center justify-center">
      <svg
        class="h-9 w-9 drop-shadow-[0_6px_12px_rgba(37,99,235,0.3)]"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="epRibTop" x1="12" y1="14" x2="46" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#8AB4FF" />
            <stop offset="48%" stop-color="#3CA6FF" />
            <stop offset="100%" stop-color="#8B8BFF" />
          </linearGradient>
          <linearGradient id="epRibTopFold" x1="10" y1="36" x2="36" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#D7E5FF" stop-opacity="0.92" />
            <stop offset="55%" stop-color="#69B7FF" stop-opacity="0.55" />
            <stop offset="100%" stop-color="#3B82F6" stop-opacity="0" />
          </linearGradient>
          <linearGradient id="epRibBot" x1="14" y1="32" x2="54" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1E40AF" />
            <stop offset="45%" stop-color="#2563EB" />
            <stop offset="100%" stop-color="#5B6BFF" />
          </linearGradient>
          <linearGradient id="epRibFront" x1="12" y1="34" x2="38" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1D4ED8" />
            <stop offset="52%" stop-color="#389BFF" />
            <stop offset="100%" stop-color="#8E8BFF" />
          </linearGradient>
        </defs>
        <path
          d="M11 39.5C11 50.8 19.8 57 32.5 57C46.5 57 55 48.2 55 37.8C55 31.6 50.7 27.6 45.2 27.6C40.1 27.6 37.2 31.1 35.9 35.1C34.5 39.2 31.4 41.3 27.8 41.3C22.4 41.3 19.6 36.8 20.6 30.8L11 39.5Z"
          fill="url(#epRibBot)"
        />
        <path
          d="M11 38.6C11 49.8 19.6 57 31.8 57H38.5C29.5 54.4 23.6 45.2 23.4 33.8C23.3 30.4 24.4 27.7 26.4 25.8L12.8 33.4C11.6 34.8 11 36.6 11 38.6Z"
          fill="url(#epRibFront)"
        />
        <path
          d="M23.5 34.2C23.9 45.3 29.6 54.1 38.2 56.8"
          stroke="#C7D8FF"
          stroke-width="1.35"
          stroke-linecap="round"
          stroke-opacity="0.82"
        />
        <path
          d="M11 38.8C10.9 25.2 14.2 12 29.2 10.6C37.6 9.8 43.4 13.8 43.4 19.8C43.4 25.4 38.6 28.4 31.4 29.4C22.4 30.7 15.2 33.5 11 38.8Z"
          fill="url(#epRibTop)"
        />
        <path
          d="M11.3 38.2C11.7 27.6 16.4 20.6 26.8 18.6C32.4 17.5 36.8 18.6 39.2 20.4C37.8 25.2 33.6 28 27.4 29.3C20.2 30.8 14.5 33.6 11.3 38.2Z"
          fill="url(#epRibTopFold)"
        />
        <path
          d="M11.2 38.4C14.8 33.2 21.8 30.4 30.5 29.2"
          stroke="#E8F1FF"
          stroke-width="1.3"
          stroke-linecap="round"
          stroke-opacity="0.9"
        />
      </svg>
    </div>

    <div class="min-w-0 leading-tight">
      <span class="text-[18px] font-bold tracking-[-0.02em] text-slate-900">EduPilot</span>
      <p v-if="showSubtitle" class="truncate text-[11px] font-medium text-slate-500">
        AI 智能学习伴侣
      </p>
    </div>
  </div>
</template>
