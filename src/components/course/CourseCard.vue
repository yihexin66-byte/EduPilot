<script setup lang="ts">
import { BookOpen, Clock, Trash2 } from 'lucide-vue-next'
import { computed } from 'vue'
import { COURSE_STATUS_LABELS, LEVEL_LABELS, type Course } from '@/types/models'
import { formatMinutes } from '@/utils/format'

/**
 * 课程卡片组件
 * 统一用于 My Courses 课程列表页，展示核心元信息、章节完成率与操作入口
 */
const props = defineProps<{
  course: Course
  totalLessons: number
  completedLessons: number
  totalMinutes: number
}>()

defineEmits<{
  delete: [course: Course]
}>()

const progressPercent = computed(() => {
  if (props.totalLessons <= 0) return 0
  return Math.round((props.completedLessons / props.totalLessons) * 100)
})

const statusToneClass = computed(() => {
  if (props.course.status === 'completed') {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-200/70'
  }
  if (props.course.status === 'active') {
    return 'bg-indigo-50 text-indigo-700 ring-indigo-200/70'
  }
  return 'bg-slate-100 text-slate-600 ring-slate-200/80'
})
</script>

<template>
  <article class="ep-card ep-card-hover flex flex-col justify-between p-5">
    <div>
      <!-- 顶部标签行 -->
      <div class="flex items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <span
            class="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
          >
            {{ course.subject }}
          </span>
          <span
            class="rounded-md bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200/70"
          >
            {{ LEVEL_LABELS[course.level] }}
          </span>
        </div>

        <span
          class="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1"
          :class="statusToneClass"
        >
          {{ COURSE_STATUS_LABELS[course.status] }}
        </span>
      </div>

      <!-- 课程标题与简介 -->
      <RouterLink :to="`/app/courses/${course.id}`" class="group mt-3.5 block">
        <h3
          class="text-base font-semibold tracking-tight text-slate-900 transition group-hover:text-blue-600"
        >
          {{ course.title }}
        </h3>
        <p class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
          {{ course.description }}
        </p>
      </RouterLink>

      <!-- 学习进度条 -->
      <div class="mt-4 space-y-1.5">
        <div class="flex items-center justify-between text-xs">
          <span class="text-slate-500">学习进度</span>
          <span class="font-medium text-slate-700">
            {{ completedLessons }} / {{ totalLessons }} 章（{{ progressPercent }}%）
          </span>
        </div>
        <div class="h-2 w-full overflow-hidden rounded-full bg-blue-100/75">
          <div
            class="h-full rounded-full transition-all duration-300"
            :class="
              progressPercent === 100
                ? 'bg-emerald-500'
                : 'bg-gradient-to-r from-[#3b7bff] to-[#60a5fa]'
            "
            :style="{ width: `${progressPercent}%` }"
          />
        </div>
      </div>
    </div>

    <!-- 底部元信息与操作按钮 -->
    <div class="mt-5 flex items-center justify-between border-t border-slate-200/50 pt-3.5">
      <div class="flex items-center gap-3 text-xs text-slate-500">
        <span class="inline-flex items-center gap-1">
          <BookOpen class="h-3.5 w-3.5 text-slate-400" />
          {{ totalLessons }} 节
        </span>
        <span class="inline-flex items-center gap-1">
          <Clock class="h-3.5 w-3.5 text-slate-400" />
          {{ formatMinutes(totalMinutes) }}
        </span>
      </div>

      <div class="flex items-center gap-1.5">
        <button
          type="button"
          class="rounded-full p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
          title="删除课程"
          @click="$emit('delete', course)"
        >
          <Trash2 class="h-4 w-4" />
        </button>
        <RouterLink
          :to="`/app/courses/${course.id}`"
          class="inline-flex items-center rounded-full bg-gradient-to-r from-[#3b7bff] to-[#2457f5] px-4 py-1.5 text-xs font-medium text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.45)] transition hover:brightness-105"
        >
          <span>进入课程</span>
        </RouterLink>
      </div>
    </div>
  </article>
</template>
