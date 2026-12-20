<script setup lang="ts">
import { BookOpen, Loader2, RefreshCw, Search, Sparkles } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import BaseSelect, { type SelectOption } from '@/components/common/BaseSelect.vue'
import StateEmpty from '@/components/common/StateEmpty.vue'
import StateError from '@/components/common/StateError.vue'
import StateLoading from '@/components/common/StateLoading.vue'
import CourseCard from '@/components/course/CourseCard.vue'
import {
  deleteCourse,
  fetchMyCoursesWithProgress,
  type CourseWithProgress,
} from '@/services/courses'
import { useToastStore } from '@/stores/toast'
import type { Course, CourseStatus } from '@/types/models'

const toast = useToastStore()

const courses = ref<CourseWithProgress[]>([])
const loading = ref(true)
const loadError = ref('')
const searchKeyword = ref('')
const selectedSubject = ref('全部')
const selectedStatus = ref<'all' | CourseStatus>('all')
const statusOptions: readonly SelectOption<'all' | CourseStatus>[] = [
  { label: '全部状态', value: 'all' },
  { label: '学习中', value: 'active' },
  { label: '已完成', value: 'completed' },
  { label: '草稿', value: 'draft' },
]
const pendingDeleteCourse = ref<Course | null>(null)
const deleting = ref(false)

/** 从 PostgreSQL 加载当前用户的全部真实课程与进度 */
async function loadCourses() {
  loading.value = true
  loadError.value = ''
  try {
    courses.value = await fetchMyCoursesWithProgress()
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '加载课程列表失败，请重试。'
  } finally {
    loading.value = false
  }
}

/** 动态提取用户已有课程的学科分类 */
const subjects = computed(() => {
  const unique = Array.from(new Set(courses.value.map((c) => c.subject)))
  return ['全部', ...unique]
})

/** 按关键词、学科与状态筛选 */
const filteredCourses = computed(() => {
  const keyword = searchKeyword.value.trim().toLowerCase()
  return courses.value.filter((course) => {
    const matchSubject =
      selectedSubject.value === '全部' || course.subject === selectedSubject.value
    const matchStatus =
      selectedStatus.value === 'all' || course.status === selectedStatus.value
    const matchKeyword =
      !keyword ||
      course.title.toLowerCase().includes(keyword) ||
      course.description.toLowerCase().includes(keyword) ||
      course.subject.toLowerCase().includes(keyword)

    return matchSubject && matchStatus && matchKeyword
  })
})

function resetFilters() {
  searchKeyword.value = ''
  selectedSubject.value = '全部'
  selectedStatus.value = 'all'
}

/** 真实删除数据库中的课程（级联删除关联章节与记录） */
async function confirmDeleteCourse() {
  if (!pendingDeleteCourse.value || deleting.value) return
  const target = pendingDeleteCourse.value
  deleting.value = true
  try {
    await deleteCourse(target.id)
    courses.value = courses.value.filter((c) => c.id !== target.id)
    pendingDeleteCourse.value = null
    toast.success(`已永久删除课程「${target.title}」`)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '删除课程失败，请重试。')
  } finally {
    deleting.value = false
  }
}

onMounted(() => {
  void loadCourses()
})
</script>

<template>
  <div class="space-y-6">
    <!-- 顶部筛选与创建工具条 -->
    <section class="ep-card p-4 sm:p-5">
      <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div class="relative flex-1 max-w-md">
          <Search
            class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            v-model="searchKeyword"
            type="text"
            placeholder="搜索课程名称、学科或简介..."
            class="ep-input !pl-9"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <BaseSelect
            v-model="selectedStatus"
            :options="statusOptions"
            aria-label="按学习状态筛选"
            class="min-w-[116px]"
          />

          <button
            type="button"
            class="ep-btn-secondary !px-3"
            :disabled="loading"
            title="刷新课程列表"
            @click="loadCourses"
          >
            <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          </button>

          <RouterLink to="/app/courses/create" class="ep-btn-primary">
            <Sparkles class="h-4 w-4" />
            <span>AI 生成新课程</span>
          </RouterLink>
        </div>
      </div>

      <!-- 学科分类标签栏 -->
      <div
        v-if="subjects.length > 1"
        class="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5"
      >
        <button
          v-for="subject in subjects"
          :key="subject"
          type="button"
          class="rounded-lg px-3 py-1.5 text-xs font-medium transition"
          :class="
            selectedSubject === subject
              ? 'bg-navy-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
          "
          @click="selectedSubject = subject"
        >
          {{ subject }}
        </button>
      </div>
    </section>

    <!-- 1. 加载状态 -->
    <StateLoading
      v-if="loading"
      label="正在加载你的课程..."
      hint="正在从数据库读取课程列表与章节学习进度"
    />

    <!-- 2. 错误状态 -->
    <StateError
      v-else-if="loadError"
      title="课程列表加载失败"
      :message="loadError"
      retry-label="重新加载"
      @retry="loadCourses"
    />

    <!-- 3. 尚未创建任何课程的空状态 -->
    <StateEmpty
      v-else-if="courses.length === 0"
      title="你还没有创建任何课程"
      description="前往 AI Course Workshop，输入你想学习的主题和目标，AI 将为你自动生成 4~6 章结构化课程与实战案例。"
      :icon="BookOpen"
    >
      <RouterLink to="/app/courses/create" class="ep-btn-primary">
        <Sparkles class="h-4 w-4" />
        <span>生成我的第一门 AI 课程</span>
      </RouterLink>
    </StateEmpty>

    <!-- 4. 筛选结果为空 -->
    <StateEmpty
      v-else-if="filteredCourses.length === 0"
      title="没有匹配筛选条件的课程"
      description="可以清空关键词或切换其他分类状态，也可以直接生成一门新课程。"
      :icon="Search"
    >
      <button type="button" class="ep-btn-secondary" @click="resetFilters">清空筛选条件</button>
    </StateEmpty>

    <!-- 5. 课程卡片网格 -->
    <section v-else class="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      <CourseCard
        v-for="course in filteredCourses"
        :key="course.id"
        :course="course"
        :total-lessons="course.totalLessons"
        :completed-lessons="course.completedLessons"
        :total-minutes="course.totalMinutes"
        @delete="pendingDeleteCourse = $event"
      />
    </section>

    <!-- 删除确认弹窗 -->
    <div
      v-if="pendingDeleteCourse"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]"
      @click.self="!deleting && (pendingDeleteCourse = null)"
    >
      <div class="ep-card w-full max-w-md p-6 shadow-xl">
        <h3 class="text-base font-semibold text-slate-900">确认永久删除该课程？</h3>
        <p class="mt-2 text-sm leading-relaxed text-slate-600">
          即将删除课程「<strong class="text-slate-900">{{ pendingDeleteCourse.title }}</strong>」以及其下全部章节与学习进度记录，此操作无法撤销。
        </p>
        <div class="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            class="ep-btn-secondary"
            :disabled="deleting"
            @click="pendingDeleteCourse = null"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-60"
            :disabled="deleting"
            @click="confirmDeleteCourse"
          >
            <Loader2 v-if="deleting" class="h-4 w-4 animate-spin" />
            <span>{{ deleting ? '正在删除...' : '确认删除' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
