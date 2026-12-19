<script setup lang="ts">
import { useId } from 'vue'

/**
 * EduPilot AI 助教专属液态玻璃领航员头像
 * 视觉语言与 DefaultAvatar / AppLogo 保持统一（蔚蓝-靛紫水晶底色 + 珍珠玻璃机身 + 发光灵动双眸 + 顶部镜面高光）
 * 可用于 AI 助教对话消息、空状态欢迎区、思考中状态以及侧边栏左下角 AI 工坊图标
 */
withDefaults(
  defineProps<{
    /** 是否处于 AI 思考/生成中状态（展示柔和脉冲光晕与呼吸眼眸） */
    thinking?: boolean
    /** 外框圆角类名（与调用方尺寸协调且避免 Tailwind 类名冲突） */
    roundedClass?: string
  }>(),
  {
    thinking: false,
    roundedClass: 'rounded-[12px]',
  },
)

const uid = useId()
</script>

<template>
  <span
    class="ep-ai-avatar relative inline-flex shrink-0 select-none items-center justify-center"
    :class="[roundedClass, thinking ? 'ep-ai-avatar--thinking' : '']"
    aria-hidden="true"
  >
    <!-- 思考态柔和外发光脉冲环 -->
    <span
      v-if="thinking"
      class="ep-ai-avatar__halo pointer-events-none absolute -inset-1 rounded-[inherit] bg-gradient-to-br from-sky-400/55 via-blue-500/45 to-violet-500/50 blur-[6px]"
    />

    <!-- 主头像容器（随外部 rounded-* 同步裁切，自带细腻玻璃镜面内边） -->
    <span
      class="relative block h-full w-full overflow-hidden rounded-[inherit] shadow-[0_6px_16px_-4px_rgba(37,99,235,0.48),0_2px_6px_-2px_rgba(79,70,229,0.3)]"
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        class="block h-full w-full"
      >
        <defs>
          <!-- 蔚蓝-靛蓝-电光紫立体渐变背景 -->
          <linearGradient :id="`epAiBg-${uid}`" x1="6" y1="2" x2="58" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#38bdf8" />
            <stop offset="44%" stop-color="#3b82f6" />
            <stop offset="80%" stop-color="#6366f1" />
            <stop offset="100%" stop-color="#7c3aed" />
          </linearGradient>

          <!-- 左上冰蓝星云柔光 -->
          <radialGradient
            :id="`epAiGlowTop-${uid}`"
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(15 12) rotate(42) scale(38)"
          >
            <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.72" />
            <stop offset="48%" stop-color="#93c5fd" stop-opacity="0.22" />
            <stop offset="100%" stop-color="#3b82f6" stop-opacity="0" />
          </radialGradient>

          <!-- 右下微紫流光折射 -->
          <radialGradient
            :id="`epAiGlowBot-${uid}`"
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(54 54) rotate(-135) scale(34)"
          >
            <stop offset="0%" stop-color="#c084fc" stop-opacity="0.52" />
            <stop offset="60%" stop-color="#818cf8" stop-opacity="0.16" />
            <stop offset="100%" stop-color="#6366f1" stop-opacity="0" />
          </radialGradient>

          <!-- 珍珠白玻璃机身渐变 -->
          <linearGradient :id="`epAiHead-${uid}`" x1="20" y1="17" x2="44" y2="49" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="58%" stop-color="#f1f6ff" />
            <stop offset="100%" stop-color="#c7dafe" />
          </linearGradient>

          <!-- 左右领航耳翼渐变 -->
          <linearGradient :id="`epAiEar-${uid}`" x1="0" y1="26" x2="0" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f0f9ff" />
            <stop offset="100%" stop-color="#93c5fd" />
          </linearGradient>

          <!-- 肩颈托弧渐变 -->
          <linearGradient :id="`epAiBody-${uid}`" x1="18" y1="49" x2="46" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.96" />
            <stop offset="100%" stop-color="#bfdbfe" stop-opacity="0.78" />
          </linearGradient>

          <!-- 深靛蓝水晶面罩 -->
          <linearGradient :id="`epAiVisor-${uid}`" x1="20" y1="24" x2="44" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1e293b" />
            <stop offset="55%" stop-color="#0f172a" />
            <stop offset="100%" stop-color="#1e1b4b" />
          </linearGradient>

          <!-- 发光冰青双眸 -->
          <linearGradient :id="`epAiEye-${uid}`" x1="0" y1="28" x2="0" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e0f2fe" />
            <stop offset="52%" stop-color="#67e8f9" />
            <stop offset="100%" stop-color="#38bdf8" />
          </linearGradient>

          <!-- 顶部天线能量球 -->
          <radialGradient
            :id="`epAiOrb-${uid}`"
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(30.8 9.2) rotate(45) scale(6)"
          >
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="48%" stop-color="#a5f3fc" />
            <stop offset="100%" stop-color="#38bdf8" />
          </radialGradient>

          <!-- 顶部穹顶玻璃反光 -->
          <linearGradient :id="`epAiDome-${uid}`" x1="32" y1="0" x2="32" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.44" />
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
          </linearGradient>

          <!-- 天线微光滤镜 -->
          <filter :id="`epAiSoftGlow-${uid}`" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="1.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <!-- 背景底色与多层星云折射光晕 -->
        <rect width="64" height="64" :fill="`url(#epAiBg-${uid})`" />
        <rect width="64" height="64" :fill="`url(#epAiGlowTop-${uid})`" />
        <rect width="64" height="64" :fill="`url(#epAiGlowBot-${uid})`" />

        <!-- 纤细倾斜星轨装饰 -->
        <ellipse
          cx="32"
          cy="35"
          rx="27.5"
          ry="10.5"
          transform="rotate(-17 32 35)"
          stroke="#ffffff"
          stroke-opacity="0.26"
          stroke-width="1.3"
        />

        <!-- 右上角 AI 四芒星与左下微星 -->
        <path
          d="M50.5 10.2L51.55 13.45L54.8 14.5L51.55 15.55L50.5 18.8L49.45 15.55L46.2 14.5L49.45 13.45L50.5 10.2Z"
          fill="#ffffff"
          fill-opacity="0.94"
        />
        <circle cx="13" cy="18.5" r="1.45" fill="#e0f2fe" fill-opacity="0.72" />
        <circle cx="12.5" cy="46.5" r="1.1" fill="#bae6fd" fill-opacity="0.58" />

        <!-- 机身立体投影（增强浮空感） -->
        <ellipse cx="32" cy="48.5" rx="14.5" ry="3.6" fill="#1e1b4b" fill-opacity="0.22" />

        <!-- 底部衔接肩颈玻璃弧 + 能量徽记 -->
        <path
          d="M17.5 64C18.8 54.4 24.4 49.5 32 49.5C39.6 49.5 45.2 54.4 46.5 64H17.5Z"
          :fill="`url(#epAiBody-${uid})`"
        />
        <path
          d="M32 53.2L33.25 56.25L36.3 57.5L33.25 58.75L32 61.8L30.75 58.75L27.7 57.5L30.75 56.25L32 53.2Z"
          fill="#38bdf8"
          fill-opacity="0.88"
        />

        <!-- 顶部领航天线与发光能量球 -->
        <rect x="30.9" y="13.2" width="2.2" height="6.8" rx="1.1" fill="#e0f2fe" />
        <circle
          cx="32"
          cy="10.8"
          r="3.7"
          :fill="`url(#epAiOrb-${uid})`"
          :filter="`url(#epAiSoftGlow-${uid})`"
        />
        <circle cx="30.9" cy="9.7" r="1.1" fill="#ffffff" fill-opacity="0.92" />

        <!-- 左右流线型领航耳翼 -->
        <rect
          x="10"
          y="27.2"
          width="5.6"
          height="12.6"
          rx="2.8"
          :fill="`url(#epAiEar-${uid})`"
        />
        <rect
          x="48.4"
          y="27.2"
          width="5.6"
          height="12.6"
          rx="2.8"
          :fill="`url(#epAiEar-${uid})`"
        />

        <!-- 珍珠玻璃圆润头部主体 -->
        <rect
          x="13.8"
          y="18.8"
          width="36.4"
          height="28.6"
          rx="13.8"
          :fill="`url(#epAiHead-${uid})`"
        />
        <!-- 头部右上/顶部细腻描边高光 -->
        <rect
          x="14.3"
          y="19.3"
          width="35.4"
          height="27.6"
          rx="13.3"
          stroke="#ffffff"
          stroke-opacity="0.85"
          stroke-width="1"
        />

        <!-- 深邃水晶面罩屏幕 -->
        <rect
          x="18.4"
          y="24.4"
          width="27.2"
          height="17.2"
          rx="8.6"
          :fill="`url(#epAiVisor-${uid})`"
        />
        <!-- 面罩内框微弱冰蓝反光 -->
        <rect
          x="18.9"
          y="24.9"
          width="26.2"
          height="16.2"
          rx="8.1"
          stroke="#7dd3fc"
          stroke-opacity="0.28"
          stroke-width="0.9"
        />

        <!-- 面罩左上斜向玻璃反光带 -->
        <path
          d="M22.5 26.2C26.5 25.1 33.8 25 38.6 25.9L28.4 33.2C24.4 32.8 21.3 30.8 20.6 28.4C20.9 27.3 21.6 26.5 22.5 26.2Z"
          fill="#ffffff"
          fill-opacity="0.12"
        />

        <!-- 灵动发光冰青双眸与微笑 -->
        <g class="ep-ai-avatar__face" :filter="`url(#epAiSoftGlow-${uid})`">
          <rect x="23.2" y="29" width="5.4" height="7.4" rx="2.7" :fill="`url(#epAiEye-${uid})`" />
          <rect x="35.4" y="29" width="5.4" height="7.4" rx="2.7" :fill="`url(#epAiEye-${uid})`" />
          <!-- 微笑弧线 -->
          <path
            d="M29.7 37.3C31 38.5 33 38.5 34.3 37.3"
            stroke="#7dd3fc"
            stroke-width="1.45"
            stroke-linecap="round"
            stroke-opacity="0.9"
          />
        </g>

        <!-- 眼神高光点与柔和腮红光点 -->
        <circle cx="24.9" cy="30.9" r="1.1" fill="#ffffff" fill-opacity="0.95" />
        <circle cx="37.1" cy="30.9" r="1.1" fill="#ffffff" fill-opacity="0.95" />
        <ellipse cx="22.1" cy="36.2" rx="1.7" ry="1" fill="#a5b4fc" fill-opacity="0.42" />
        <ellipse cx="41.9" cy="36.2" rx="1.7" ry="1" fill="#a5b4fc" fill-opacity="0.42" />

        <!-- 顶部液态玻璃穹顶反光 -->
        <ellipse cx="32" cy="8.5" rx="26" ry="13" :fill="`url(#epAiDome-${uid})`" />
      </svg>

      <!-- 液态玻璃边缘高光内描边 -->
      <span
        class="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.68),inset_0_-1px_1px_rgba(30,27,75,0.16)] ring-1 ring-inset ring-white/35"
      />
    </span>
  </span>
</template>

<style scoped>
@keyframes epAiHaloPulse {
  0%,
  100% {
    opacity: 0.45;
    transform: scale(0.96);
  }
  50% {
    opacity: 0.9;
    transform: scale(1.06);
  }
}

@keyframes epAiFaceBlink {
  0%,
  100% {
    opacity: 0.72;
  }
  50% {
    opacity: 1;
  }
}

.ep-ai-avatar__halo {
  animation: epAiHaloPulse 1.8s ease-in-out infinite;
}

.ep-ai-avatar--thinking .ep-ai-avatar__face {
  animation: epAiFaceBlink 1.2s ease-in-out infinite;
}
</style>
