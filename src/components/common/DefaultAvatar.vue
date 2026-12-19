<script setup lang="ts">
import { useId } from 'vue'

/**
 * EduPilot 专属液态蓝晶默认头像
 * 当用户未设置自定义头像或头像加载失败时展示，与整体 Liquid Glass 蓝调宇宙视觉统一
 */
const uid = useId()
</script>

<template>
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    class="h-full w-full select-none"
    aria-hidden="true"
  >
    <defs>
      <!-- 背景天穹蔚蓝渐变 -->
      <linearGradient :id="`epAvBg-${uid}`" x1="8" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#60a5fa" />
        <stop offset="48%" stop-color="#3b7bff" />
        <stop offset="100%" stop-color="#4338ca" />
      </linearGradient>
      <!-- 左上柔和星云光晕 -->
      <radialGradient :id="`epAvGlow-${uid}`" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(18 14) rotate(45) scale(36)">
        <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.72" />
        <stop offset="55%" stop-color="#93c5fd" stop-opacity="0.18" />
        <stop offset="100%" stop-color="#3b82f6" stop-opacity="0" />
      </radialGradient>
      <!-- 珍珠白玻璃人物主体渐变 -->
      <linearGradient :id="`epAvHead-${uid}`" x1="22" y1="15" x2="42" y2="39" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="68%" stop-color="#edf4ff" />
        <stop offset="100%" stop-color="#c7ddff" />
      </linearGradient>
      <linearGradient :id="`epAvBody-${uid}`" x1="14" y1="39" x2="50" y2="64" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.98" />
        <stop offset="60%" stop-color="#e2eeff" stop-opacity="0.94" />
        <stop offset="100%" stop-color="#bfdbfe" stop-opacity="0.88" />
      </linearGradient>
      <!-- 顶部镜面弧形反光 -->
      <linearGradient :id="`epAvShine-${uid}`" x1="32" y1="2" x2="32" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.42" />
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
      </linearGradient>
      <clipPath :id="`epAvClip-${uid}`">
        <circle cx="32" cy="32" r="32" />
      </clipPath>
    </defs>

    <g :clip-path="`url(#epAvClip-${uid})`">
      <!-- 蓝紫通透底色 -->
      <rect width="64" height="64" :fill="`url(#epAvBg-${uid})`" />
      <rect width="64" height="64" :fill="`url(#epAvGlow-${uid})`" />

      <!-- 极细轨道光环装饰 -->
      <ellipse
        cx="32"
        cy="36"
        rx="28"
        ry="10"
        transform="rotate(-18 32 36)"
        stroke="#ffffff"
        stroke-opacity="0.22"
        stroke-width="1.2"
      />

      <!-- 右上角星芒微光 -->
      <path
        d="M49 12.5L50.15 15.85L53.5 17L50.15 18.15L49 21.5L47.85 18.15L44.5 17L47.85 15.85L49 12.5Z"
        fill="#ffffff"
        fill-opacity="0.9"
      />
      <circle cx="15.5" cy="22" r="1.4" fill="#ffffff" fill-opacity="0.65" />

      <!-- 珍珠玻璃质感人物轮廓 -->
      <path
        d="M11 63C11.8 50.2 20.6 42.5 32 42.5C43.4 42.5 52.2 50.2 53 63H11Z"
        :fill="`url(#epAvBody-${uid})`"
      />
      <circle cx="32" cy="27.5" r="10.8" :fill="`url(#epAvHead-${uid})`" />

      <!-- 头部柔和镜面高光点 -->
      <ellipse
        cx="28.6"
        cy="23.4"
        rx="3.6"
        ry="2.1"
        transform="rotate(-24 28.6 23.4)"
        fill="#ffffff"
        fill-opacity="0.8"
      />

      <!-- 顶部玻璃穹顶反光 -->
      <ellipse cx="32" cy="11" rx="22" ry="12" :fill="`url(#epAvShine-${uid})`" />
    </g>
  </svg>
</template>
