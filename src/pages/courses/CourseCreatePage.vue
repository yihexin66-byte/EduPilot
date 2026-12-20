<script setup lang="ts">
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Wand2,
} from 'lucide-vue-next'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseSelect, { type SelectOption } from '@/components/common/BaseSelect.vue'
import MarkdownRenderer from '@/components/common/MarkdownRenderer.vue'
import StateEmpty from '@/components/common/StateEmpty.vue'
import StateError from '@/components/common/StateError.vue'
import StateLoading from '@/components/common/StateLoading.vue'
import { generateCourseWithAI } from '@/services/ai'
import { createCourseWithLessons } from '@/services/courses'
import { useToastStore } from '@/stores/toast'
import { LEVEL_LABELS, type CourseLevel, type GeneratedCourseDraft } from '@/types/models'

const router = useRouter()
const toast = useToastStore()

/** 课程生成表单输入 */
const topic = ref('')
const subject = ref('编程开发')
const level = ref<CourseLevel>('beginner')
const lessonCount = ref(5)
const goal = ref('')

const subjectOptions = [
  '编程开发',
  '前端工程',
  '数据与数据库',
  '计算机基础',
  '人工智能入门',
  '产品与职场',
]

const subjectSelectOptions: readonly SelectOption<string>[] = subjectOptions.map((opt) => ({
  label: opt,
  value: opt,
}))

const presetPrompts = [
  {
    topic: 'JavaScript 从零到入门',
    subject: '编程开发',
    level: 'beginner' as CourseLevel,
    lessonCount: 5,
    goal: '掌握 JavaScript 基础语法、变量、函数和常见数组操作，能够读懂并编写基础网页交互逻辑。',
  },
  {
    topic: 'SQL 数据库查询与建表实战',
    subject: '数据与数据库',
    level: 'beginner' as CourseLevel,
    lessonCount: 4,
    goal: '理解主键外键关系、常见 SELECT/JOIN 查询与索引基础，能够看懂并设计 Web 应用数据库。',
  },
  {
    topic: 'Vue 3 组合式 API 核心实战',
    subject: '前端工程',
    level: 'intermediate' as CourseLevel,
    lessonCount: 5,
    goal: '熟练掌握 ref、computed、组件通信与页面状态管理，能够独立维护中小型 Vue 3 + TS 项目。',
  },
]

const generating = ref(false)
const saving = ref(false)
const generateError = ref('')
const draft = ref<GeneratedCourseDraft | null>(null)
const usageInfo = ref<{ model: string; total_tokens: number | null } | null>(null)
const expandedLessonIndex = ref<number | null>(0)

function applyPreset(preset: (typeof presetPrompts)[number]) {
  topic.value = preset.topic
  subject.value = preset.subject
  level.value = preset.level
  lessonCount.value = preset.lessonCount
  goal.value = preset.goal
  generateError.value = ''
}

/**
 * 调用真实 Supabase Edge Function (ai-service, action: "generate_course")
 * 安全要求：前端绝不持有 AI API Key，且绝不在失败时伪造成功结果
 */
async function handleGenerate() {
  generateError.value = ''

  if (topic.value.trim().length < 2) {
    toast.warning('请先填写你想学习的课程名称或主题（至少 2 个字符）。')
    return
  }

  if (goal.value.trim().length < 4) {
    toast.warning('请简单描述你的学习目标（至少 4 个字符），帮助 AI 定制更精准的课程内容。')
    return
  }

  generating.value = true
  draft.value = null
  usageInfo.value = null

  try {
    const result = await generateCourseWithAI({
      topic: topic.value.trim(),
      subject: subject.value,
      level: level.value,
      goal: goal.value.trim(),
      lessonCount: lessonCount.value,
    })

    draft.value = result.draft
    usageInfo.value = result.usage ?? null
    expandedLessonIndex.value = 0
    toast.success(`课程《${result.draft.title}》已生成，请预览确认后保存到数据库！`)
  } catch (err) {
    generateError.value =
      err instanceof Error ? err.message : 'AI 课程生成失败，请检查服务端配置后重试。'
  } finally {
    generating.value = false
  }
}

/**
 * 将用户确认后的课程与全部章节真实写入 PostgreSQL（courses + lessons 表）
 */
async function handleSaveCourse() {
  if (!draft.value || saving.value) return
  if (!draft.value.title.trim()) {
    toast.warning('课程标题不能为空。')
    return
  }

  saving.value = true
  try {
    const created = await createCourseWithLessons(draft.value)
    toast.success(`课程《${created.title}》已成功保存，立即进入学习！`)
    await router.push(`/app/courses/${created.id}`)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '保存课程失败，请稍后重试。')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <!-- ==================== 左侧：课程需求配置表单 ==================== -->
      <section class="ep-card p-5 sm:p-6 lg:col-span-5">
        <div class="flex items-center gap-2.5">
          <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Wand2 class="h-4 w-4" />
          </div>
          <div>
            <h2 class="text-base font-semibold text-slate-900">定义你的学习需求</h2>
            <p class="text-xs text-slate-500">AI 将生成 4~6 章通俗易懂、附带实战案例的结构化课程</p>
          </div>
        </div>

        <!-- 快速填入示例主题 -->
        <div class="mt-4">
          <p class="text-[11px] font-medium text-slate-500">快速填入常见学习主题：</p>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <button
              v-for="preset in presetPrompts"
              :key="preset.topic"
              type="button"
              :disabled="generating"
              class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
              @click="applyPreset(preset)"
            >
              {{ preset.topic }}
            </button>
          </div>
        </div>

        <form class="mt-5 space-y-4" @submit.prevent="handleGenerate">
          <div>
            <label for="course-topic" class="mb-1.5 block text-xs font-medium text-slate-700">
              课程名称 / 学习主题 <span class="text-red-500">*</span>
            </label>
            <input
              id="course-topic"
              v-model="topic"
              type="text"
              maxlength="100"
              placeholder="例如：JavaScript 从零到入门"
              class="ep-input"
            />
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="course-subject" class="mb-1.5 block text-xs font-medium text-slate-700">
                学科分类
              </label>
              <BaseSelect
                id="course-subject"
                v-model="subject"
                :options="subjectSelectOptions"
                aria-label="学科分类"
                class="w-full"
              />
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-medium text-slate-700">
                章节数量（4~6 章）
              </label>
              <div class="grid grid-cols-3 gap-1.5">
                <button
                  v-for="count in [4, 5, 6]"
                  :key="count"
                  type="button"
                  class="rounded-lg border py-2 text-xs font-medium transition"
                  :class="
                    lessonCount === count
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  "
                  @click="lessonCount = count"
                >
                  {{ count }} 章
                </button>
              </div>
            </div>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-medium text-slate-700">当前学习水平</label>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="lv in (['beginner', 'intermediate', 'advanced'] as CourseLevel[])"
                :key="lv"
                type="button"
                class="rounded-xl border px-3 py-2 text-xs font-medium transition"
                :class="
                  level === lv
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                "
                @click="level = lv"
              >
                {{ LEVEL_LABELS[lv] }}
              </button>
            </div>
          </div>

          <div>
            <label for="course-goal" class="mb-1.5 block text-xs font-medium text-slate-700">
              学习目标 <span class="text-red-500">*</span>
            </label>
            <textarea
              id="course-goal"
              v-model="goal"
              rows="4"
              maxlength="600"
              placeholder="描述你希望学完后掌握什么能力，例如：掌握 JavaScript 基础语法和常见操作..."
              class="ep-input resize-none"
            />
          </div>

          <button
            type="submit"
            class="ep-btn-primary w-full !py-2.5 disabled:opacity-60"
            :disabled="generating || saving"
          >
            <Loader2 v-if="generating" class="h-4 w-4 animate-spin" />
            <Sparkles v-else class="h-4 w-4" />
            <span>{{ generating ? 'AI 正在生成完整课程与讲义（约 15~40 秒）...' : '开始 AI 生成课程' }}</span>
          </button>

          <p class="text-[11px] leading-relaxed text-slate-400">
            请求经由 Supabase Edge Function（<code class="font-mono">ai-service</code>）安全调用大模型，API 密钥仅保存于服务端 Secrets。
          </p>
        </form>
      </section>

      <!-- ==================== 右侧：AI 课程结构化预览区 ==================== -->
      <section class="lg:col-span-7">
        <!-- 1. AI 生成中状态 -->
        <StateLoading
          v-if="generating"
          label="AI 导师正在为你编写结构化课程与实战讲义..."
          hint="正在通过 Edge Function 生成 4~6 章完整 Markdown 内容并校验 JSON 结构，请耐心等待约 15~40 秒"
        />

        <!-- 2. 错误与重试状态 -->
        <div v-else-if="generateError" class="space-y-3">
          <StateError
            title="AI 课程生成失败"
            :message="generateError"
            retry-label="重新生成课程"
            @retry="handleGenerate"
          />
          <p class="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs leading-relaxed text-slate-500">
            排查提示：如果你尚未部署 Edge Function 或尚未配置 <code class="font-mono">AI_API_BASE_URL</code> /
            <code class="font-mono">AI_API_KEY</code> / <code class="font-mono">AI_MODEL</code>，请按项目文档
            <code class="font-mono text-indigo-700">docs/ai-edge-function-setup.md</code> 完成一次配置即可。
          </p>
        </div>

        <!-- 3. 尚未生成时的空状态 -->
        <StateEmpty
          v-else-if="!draft"
          title="等待生成你的专属课程"
          description="填写左侧学习需求并点击生成，AI 返回的结构化大纲与完整讲义将展示在这里。预览满意后再点击保存写入数据库。"
          :icon="BookOpen"
        />

        <!-- 4. 生成完成后的课程预览与编辑确认 -->
        <div v-else class="ep-card overflow-hidden">
          <div class="border-b border-slate-100 bg-slate-50/70 p-5 sm:p-6">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                  {{ draft.subject }}
                </span>
                <span class="rounded-md bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                  {{ LEVEL_LABELS[draft.level] }}
                </span>
                <span class="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 class="h-3.5 w-3.5" />
                  结构校验通过 · 共 {{ draft.lessons.length }} 章
                </span>
              </div>

              <span
                v-if="usageInfo"
                class="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200"
              >
                {{ usageInfo.model
                }}{{ usageInfo.total_tokens ? ` · ${usageInfo.total_tokens} tokens` : '' }}
              </span>
            </div>

            <!-- 允许保存前微调课程标题与简介 -->
            <div class="mt-4 space-y-2.5">
              <input
                v-model="draft.title"
                type="text"
                aria-label="课程标题"
                class="ep-input !text-base !font-semibold"
              />
              <textarea
                v-model="draft.description"
                rows="2"
                aria-label="课程简介"
                class="ep-input resize-none text-xs leading-relaxed"
              />
            </div>
          </div>

          <!-- 章节手风琴预览列表 -->
          <div class="divide-y divide-slate-100 p-4 sm:p-6">
            <div
              v-for="(lesson, idx) in draft.lessons"
              :key="idx"
              class="py-3 first:pt-0 last:pb-0"
            >
              <button
                type="button"
                class="flex w-full items-start justify-between gap-3 text-left"
                @click="expandedLessonIndex = expandedLessonIndex === idx ? null : idx"
              >
                <div class="flex items-start gap-3">
                  <span
                    class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-50 text-xs font-semibold text-indigo-700"
                  >
                    {{ idx + 1 }}
                  </span>
                  <div>
                    <p class="text-sm font-semibold text-slate-900">{{ lesson.title }}</p>
                    <p class="mt-0.5 text-xs text-slate-500">{{ lesson.summary }}</p>
                  </div>
                </div>

                <div class="flex shrink-0 items-center gap-2 text-xs text-slate-400">
                  <span class="hidden items-center gap-1 sm:inline-flex">
                    <Clock class="h-3.5 w-3.5" />
                    {{ lesson.estimated_minutes }}m
                  </span>
                  <ChevronUp v-if="expandedLessonIndex === idx" class="h-4 w-4 text-slate-500" />
                  <ChevronDown v-else class="h-4 w-4 text-slate-400" />
                </div>
              </button>

              <!-- 展开后的 Markdown 讲义预览 -->
              <div
                v-if="expandedLessonIndex === idx"
                class="mt-3 ml-9 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
              >
                <MarkdownRenderer :content="lesson.content_md" compact />
              </div>
            </div>
          </div>

          <!-- 底部确认保存操作条 -->
          <div
            class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:px-6"
          >
            <button
              type="button"
              class="ep-btn-secondary"
              :disabled="generating || saving"
              @click="handleGenerate"
            >
              <RotateCcw class="h-4 w-4" />
              <span>重新生成</span>
            </button>

            <button
              type="button"
              class="ep-btn-primary"
              :disabled="saving"
              @click="handleSaveCourse"
            >
              <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
              <Save v-else class="h-4 w-4" />
              <span>{{ saving ? '正在写入数据库...' : '确认并保存课程' }}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
