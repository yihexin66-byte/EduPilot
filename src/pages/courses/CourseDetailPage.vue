<script setup lang="ts">
import {
  ArrowLeft,
  BookOpen,
  BotMessageSquare,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  Pencil,
  Play,
  Trash2,
} from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BaseSelect, { type SelectOption } from '@/components/common/BaseSelect.vue'
import StateEmpty from '@/components/common/StateEmpty.vue'
import StateError from '@/components/common/StateError.vue'
import StateLoading from '@/components/common/StateLoading.vue'
import {
  deleteCourse,
  fetchCourseDetail,
  updateCourse,
  type LessonWithProgress,
} from '@/services/courses'
import { useToastStore } from '@/stores/toast'
import {
  COURSE_STATUS_LABELS,
  LESSON_STATUS_LABELS,
  LEVEL_LABELS,
  type Course,
  type CourseLevel,
  type CourseStatus,
} from '@/types/models'
import { formatDate, formatMinutes } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()

const course = ref<Course | null>(null)
const lessons = ref<LessonWithProgress[]>([])
const loading = ref(true)
const loadError = ref('')
const updatingStatus = ref(false)

/** 编辑课程信息弹窗状态 */
const editModalOpen = ref(false)
const editTitle = ref('')
const editDescription = ref('')
const editSubject = ref('')
const editLevel = ref<CourseLevel>('beginner')
const savingEdit = ref(false)

/** 删除确认弹窗状态 */
const deleteModalOpen = ref(false)
const deleting = ref(false)

/** 递增请求序号：防止快速切换不同课程路由时，旧请求晚返回覆盖新数据 */
let loadSeq = 0

async function loadCourseDetail() {
  const courseId = String(route.params.id ?? '')
  if (!courseId) return

  const currentSeq = ++loadSeq
  loading.value = true
  loadError.value = ''
  try {
    const data = await fetchCourseDetail(courseId)
    if (currentSeq !== loadSeq) return
    if (!data) {
      course.value = null
      lessons.value = []
      return
    }
    course.value = data.course
    lessons.value = data.lessons
  } catch (err) {
    if (currentSeq !== loadSeq) return
    loadError.value = err instanceof Error ? err.message : '加载课程详情失败，请重试。'
  } finally {
    if (currentSeq === loadSeq) {
      loading.value = false
    }
  }
}

watch(
  () => route.params.id,
  () => {
    void loadCourseDetail()
  },
  { immediate: true },
)

const completedCount = computed(
  () => lessons.value.filter((l) => l.progressStatus === 'completed').length,
)

const totalMinutes = computed(() =>
  lessons.value.reduce((sum, l) => sum + l.estimated_minutes, 0),
)

const progressPercent = computed(() => {
  if (lessons.value.length === 0) return 0
  return Math.round((completedCount.value / lessons.value.length) * 100)
})

/** 推荐下一节待学习章节 */
const nextLesson = computed(() => {
  return lessons.value.find((l) => l.progressStatus !== 'completed') ?? lessons.value[0] ?? null
})

const statusSelectOptions: readonly SelectOption<CourseStatus>[] = [
  { label: '草稿', value: 'draft' },
  { label: '学习中', value: 'active' },
  { label: '已完成', value: 'completed' },
]

const levelSelectOptions: readonly SelectOption<CourseLevel>[] = [
  { label: '初学者', value: 'beginner' },
  { label: '进阶提升', value: 'intermediate' },
  { label: '深入实战', value: 'advanced' },
]

async function handleStatusChange(newStatus: CourseStatus) {
  if (!course.value || updatingStatus.value) return
  updatingStatus.value = true
  try {
    const updated = await updateCourse(course.value.id, { status: newStatus })
    course.value = updated
    toast.success(`课程状态已更新为「${COURSE_STATUS_LABELS[newStatus]}」`)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '更新课程状态失败')
  } finally {
    updatingStatus.value = false
  }
}

function openEditModal() {
  if (!course.value) return
  editTitle.value = course.value.title
  editDescription.value = course.value.description
  editSubject.value = course.value.subject
  editLevel.value = course.value.level
  editModalOpen.value = true
}

async function handleSaveEdit() {
  if (!course.value || savingEdit.value) return
  if (editTitle.value.trim().length < 2) {
    toast.warning('课程名称至少需要 2 个字符。')
    return
  }

  savingEdit.value = true
  try {
    const updated = await updateCourse(course.value.id, {
      title: editTitle.value.trim(),
      description: editDescription.value.trim(),
      subject: editSubject.value.trim() || course.value.subject,
      level: editLevel.value,
    })
    course.value = updated
    editModalOpen.value = false
    toast.success('课程信息已保存更新')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '保存课程修改失败')
  } finally {
    savingEdit.value = false
  }
}

async function handleConfirmDelete() {
  if (!course.value || deleting.value) return
  deleting.value = true
  try {
    const title = course.value.title
    await deleteCourse(course.value.id)
    toast.success(`已删除课程「${title}」`)
    await router.replace('/app/courses')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '删除课程失败')
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- 返回面包屑 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <RouterLink
        to="/app/courses"
        class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-indigo-600"
      >
        <ArrowLeft class="h-3.5 w-3.5" />
        <span>返回我的课程</span>
      </RouterLink>

      <div v-if="course" class="flex items-center gap-2">
        <button
          type="button"
          class="ep-btn-secondary !px-3 !py-1.5 text-xs"
          @click="openEditModal"
        >
          <Pencil class="h-3.5 w-3.5" />
          <span>编辑课程</span>
        </button>
        <button
          type="button"
          class="ep-btn-secondary !border-red-200 !px-3 !py-1.5 text-xs !text-red-600 hover:!bg-red-50"
          @click="deleteModalOpen = true"
        >
          <Trash2 class="h-3.5 w-3.5" />
          <span>删除</span>
        </button>
      </div>
    </div>

    <!-- 1. 加载状态 -->
    <StateLoading
      v-if="loading"
      label="正在加载课程详情与章节目录..."
      hint="正在读取课程信息与各章节完成进度"
    />

    <!-- 2. 错误状态 -->
    <StateError
      v-else-if="loadError"
      title="读取课程详情失败"
      :message="loadError"
      retry-label="重新加载"
      @retry="loadCourseDetail"
    />

    <!-- 3. 课程不存在或无权访问 -->
    <StateEmpty
      v-else-if="!course"
      title="未找到该课程"
      description="该课程可能已被删除，或不属于当前登录账号。"
      :icon="BookOpen"
    >
      <RouterLink to="/app/courses" class="ep-btn-primary">返回我的课程</RouterLink>
    </StateEmpty>

    <!-- 4. 课程详情与章节列表 -->
    <template v-else>
      <section class="ep-card p-6 sm:p-7">
        <div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div class="max-w-2xl space-y-3">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                {{ course.subject }}
              </span>
              <span class="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {{ LEVEL_LABELS[course.level] }}
              </span>
              <span class="text-xs text-slate-400">
                创建于 {{ formatDate(course.created_at) }}
              </span>
            </div>

            <h2 class="text-2xl font-semibold tracking-tight text-slate-900">
              {{ course.title }}
            </h2>
            <p class="text-sm leading-relaxed text-slate-600">
              {{ course.description }}
            </p>

            <div class="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500">
              <span class="inline-flex items-center gap-1.5">
                <BookOpen class="h-4 w-4 text-slate-400" />
                共 {{ lessons.length }} 个章节
              </span>
              <span class="inline-flex items-center gap-1.5">
                <Clock class="h-4 w-4 text-slate-400" />
                预计 {{ formatMinutes(totalMinutes) }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <CheckCircle2 class="h-4 w-4 text-emerald-500" />
                已完成 {{ completedCount }} / {{ lessons.length }} 章
              </span>
            </div>
          </div>

          <!-- 右侧进度与主操作 -->
          <div class="flex w-full flex-col gap-3 sm:w-auto lg:min-w-[240px]">
            <div class="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-medium text-slate-600">整体进度</span>
                <span class="font-semibold text-indigo-700">{{ progressPercent }}%</span>
              </div>
              <div class="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  class="h-full rounded-full transition-all duration-300"
                  :class="progressPercent === 100 ? 'bg-emerald-500' : 'bg-indigo-600'"
                  :style="{ width: `${progressPercent}%` }"
                />
              </div>

              <div class="mt-3 flex items-center justify-between gap-2">
                <span class="text-[11px] text-slate-500">课程状态</span>
                <BaseSelect
                  :model-value="course.status"
                  :options="statusSelectOptions"
                  :disabled="updatingStatus"
                  size="sm"
                  align="right"
                  aria-label="更新课程状态"
                  class="min-w-[96px]"
                  @change="handleStatusChange"
                />
              </div>
            </div>

            <RouterLink
              v-if="nextLesson"
              :to="`/app/lessons/${nextLesson.id}`"
              class="ep-btn-primary w-full"
            >
              <Play class="h-4 w-4" />
              <span>{{ completedCount > 0 ? '继续学习下一章' : '开始第一章学习' }}</span>
            </RouterLink>

            <RouterLink
              :to="{ path: '/app/assistant', query: { courseId: course.id } }"
              class="ep-btn-secondary w-full"
            >
              <BotMessageSquare class="h-4 w-4 text-indigo-600" />
              <span>围绕本课程问 AI 助教</span>
            </RouterLink>
          </div>
        </div>
      </section>

      <!-- 章节目录列表 -->
      <section class="ep-card overflow-hidden">
        <div class="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h3 class="text-base font-semibold text-slate-900">课程章节目录</h3>
          <p class="mt-0.5 text-xs text-slate-500">
            按 <code class="font-mono">sort_order</code> 顺序排列，点击任意章节进入沉浸式学习
          </p>
        </div>

        <div v-if="lessons.length === 0" class="p-6">
          <StateEmpty
            title="本课程暂无章节内容"
            description="你可以删除该空课程后重新通过 AI Course Workshop 生成。"
            :icon="BookOpen"
          />
        </div>

        <div v-else class="divide-y divide-slate-100">
          <RouterLink
            v-for="lesson in lessons"
            :key="lesson.id"
            :to="`/app/lessons/${lesson.id}`"
            class="group flex flex-col justify-between gap-3 px-5 py-4 transition hover:bg-slate-50/90 sm:flex-row sm:items-center sm:px-6"
          >
            <div class="flex items-start gap-3.5">
              <div class="mt-0.5 shrink-0">
                <CheckCircle2
                  v-if="lesson.progressStatus === 'completed'"
                  class="h-5 w-5 text-emerald-500"
                />
                <Play
                  v-else-if="lesson.progressStatus === 'in_progress'"
                  class="h-5 w-5 text-indigo-600"
                />
                <Circle v-else class="h-5 w-5 text-slate-300" />
              </div>

              <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-mono text-[11px] font-semibold text-slate-400">
                    {{ String(lesson.sort_order).padStart(2, '0') }}
                  </span>
                  <h4
                    class="text-sm font-semibold text-slate-900 transition group-hover:text-indigo-600"
                  >
                    {{ lesson.title }}
                  </h4>
                </div>
                <p class="text-xs leading-relaxed text-slate-500">{{ lesson.summary }}</p>
              </div>
            </div>

            <div class="flex shrink-0 items-center justify-between gap-3 pl-8 sm:justify-end sm:pl-0">
              <span class="inline-flex items-center gap-1 text-xs text-slate-400">
                <Clock class="h-3.5 w-3.5" />
                {{ lesson.estimated_minutes }} 分钟
              </span>
              <span
                class="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                :class="
                  lesson.progressStatus === 'completed'
                    ? 'bg-emerald-50 text-emerald-700'
                    : lesson.progressStatus === 'in_progress'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'bg-slate-100 text-slate-500'
                "
              >
                {{ LESSON_STATUS_LABELS[lesson.progressStatus] }}
              </span>
            </div>
          </RouterLink>
        </div>
      </section>
    </template>

    <!-- 编辑课程弹窗 -->
    <div
      v-if="editModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]"
      @click.self="!savingEdit && (editModalOpen = false)"
    >
      <div class="ep-card w-full max-w-lg p-6 shadow-xl">
        <h3 class="text-base font-semibold text-slate-900">编辑课程信息</h3>
        <form class="mt-4 space-y-4" @submit.prevent="handleSaveEdit">
          <div>
            <label for="edit-title" class="mb-1 block text-xs font-medium text-slate-700">
              课程名称
            </label>
            <input id="edit-title" v-model="editTitle" type="text" class="ep-input" />
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label for="edit-subject" class="mb-1 block text-xs font-medium text-slate-700">
                学科分类
              </label>
              <input id="edit-subject" v-model="editSubject" type="text" class="ep-input" />
            </div>
            <div>
              <label for="edit-level" class="mb-1 block text-xs font-medium text-slate-700">
                学习水平
              </label>
              <BaseSelect
                id="edit-level"
                v-model="editLevel"
                :options="levelSelectOptions"
                aria-label="学习水平"
                class="w-full"
              />
            </div>
          </div>

          <div>
            <label for="edit-desc" class="mb-1 block text-xs font-medium text-slate-700">
              课程简介
            </label>
            <textarea
              id="edit-desc"
              v-model="editDescription"
              rows="3"
              class="ep-input resize-none"
            />
          </div>

          <div class="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              class="ep-btn-secondary"
              :disabled="savingEdit"
              @click="editModalOpen = false"
            >
              取消
            </button>
            <button type="submit" class="ep-btn-primary" :disabled="savingEdit">
              <Loader2 v-if="savingEdit" class="h-4 w-4 animate-spin" />
              <span>{{ savingEdit ? '保存中...' : '保存修改' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- 删除确认弹窗 -->
    <div
      v-if="deleteModalOpen && course"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]"
      @click.self="!deleting && (deleteModalOpen = false)"
    >
      <div class="ep-card w-full max-w-md p-6 shadow-xl">
        <h3 class="text-base font-semibold text-slate-900">确认永久删除该课程？</h3>
        <p class="mt-2 text-sm leading-relaxed text-slate-600">
          删除课程「<strong class="text-slate-900">{{ course.title }}</strong>」将同步删除全部章节及学习记录，无法撤销。
        </p>
        <div class="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            class="ep-btn-secondary"
            :disabled="deleting"
            @click="deleteModalOpen = false"
          >
            取消
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-60"
            :disabled="deleting"
            @click="handleConfirmDelete"
          >
            <Loader2 v-if="deleting" class="h-4 w-4 animate-spin" />
            <span>{{ deleting ? '删除中...' : '确认删除' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
