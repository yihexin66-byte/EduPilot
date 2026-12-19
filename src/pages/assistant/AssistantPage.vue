<script setup lang="ts">
import {
  AlertCircle,
  BookOpen,
  BotMessageSquare,
  FileText,
  Lightbulb,
  Loader2,
  MessageSquarePlus,
  PanelLeft,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-vue-next'
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import MarkdownRenderer from '@/components/common/MarkdownRenderer.vue'
import StateError from '@/components/common/StateError.vue'
import StateLoading from '@/components/common/StateLoading.vue'
import { sendTutorChatWithAI } from '@/services/ai'
import {
  clearConversationMessages,
  createConversation,
  createMessage,
  deleteConversation,
  fetchConversations,
  fetchMessages,
  updateConversation,
} from '@/services/assistant'
import { fetchMyCoursesWithProgress, type CourseWithProgress } from '@/services/courses'
import { fetchLessonDetail } from '@/services/lessons'
import { useToastStore } from '@/stores/toast'
import type { Conversation, Message } from '@/types/models'
import { formatShortDateTime } from '@/utils/format'

const route = useRoute()
const toast = useToastStore()

/** 真实课程列表、会话列表与当前会话消息 */
const courses = ref<CourseWithProgress[]>([])
const conversations = ref<Conversation[]>([])
const activeConversationId = ref<string>('')
const messages = ref<Message[]>([])

/** 上下文：关联课程 ID 与可选章节上下文 */
const selectedCourseId = ref<string>('')
const activeLessonContext = ref<{ id: string; title: string; courseId: string } | null>(null)

/** 页面与交互状态 */
const initializing = ref(true)
const initError = ref('')
const loadingMessages = ref(false)
const creatingConv = ref(false)
const clearingMessages = ref(false)
const sending = ref(false)
const chatError = ref('')
const lastFailedPrompt = ref('')
const inputContent = ref('')
const mobileHistoryOpen = ref(false)
const messageListRef = ref<HTMLElement | null>(null)

/** 需求文档规定的三个快捷提问按钮 */
const quickPrompts = [
  {
    label: '通俗解释',
    prompt: '请用零基础初学者也能听懂的日常语言，通俗解释一下这个核心概念，并说明为什么需要它。',
  },
  {
    label: '举例说明',
    prompt: '请给我举一个贴近真实开发或日常生活的具体例子，带简洁代码或步骤演示。',
  },
  {
    label: '深入讲解',
    prompt: '请深入讲解它背后的核心原理、初学者常见理解误区以及实际使用时的注意事项。',
  },
]

const activeConversation = computed(
  () => conversations.value.find((c) => c.id === activeConversationId.value) ?? null,
)

function getCourseTitle(courseId: string | null) {
  if (!courseId) return '通用学习'
  return courses.value.find((c) => c.id === courseId)?.title ?? '关联课程'
}

async function scrollToBottom() {
  await nextTick()
  if (messageListRef.value) {
    messageListRef.value.scrollTop = messageListRef.value.scrollHeight
  }
}

/** 递增消息加载序号：防止快速切换左侧历史会话时，旧会话消息晚返回覆盖当前会话 */
let messagesLoadSeq = 0

/** 加载指定会话的历史消息 */
async function loadMessagesForConversation(conversationId: string) {
  const currentSeq = ++messagesLoadSeq
  if (!conversationId) {
    messages.value = []
    loadingMessages.value = false
    return
  }
  loadingMessages.value = true
  chatError.value = ''
  lastFailedPrompt.value = ''
  try {
    const loaded = await fetchMessages(conversationId)
    if (currentSeq !== messagesLoadSeq) return
    messages.value = loaded
    await scrollToBottom()
  } catch (err) {
    if (currentSeq !== messagesLoadSeq) return
    chatError.value = err instanceof Error ? err.message : '加载历史消息失败，请重试。'
  } finally {
    if (currentSeq === messagesLoadSeq) {
      loadingMessages.value = false
    }
  }
}

/** 页面初始化：读取用户课程与历史会话，刷新后自动恢复最近会话 */
async function initializeAssistant() {
  initializing.value = true
  initError.value = ''
  try {
    const [courseList, convList] = await Promise.all([
      fetchMyCoursesWithProgress(),
      fetchConversations(),
    ])
    courses.value = courseList
    conversations.value = convList

    const queryCourseId = typeof route.query.courseId === 'string' ? route.query.courseId : ''
    const queryLessonId = typeof route.query.lessonId === 'string' ? route.query.lessonId : ''

    // 若从章节学习页跳转而来，自动加载该章节真实上下文并新建专属会话
    if (queryLessonId) {
      const lessonData = await fetchLessonDetail(queryLessonId)
      if (lessonData) {
        activeLessonContext.value = {
          id: lessonData.lesson.id,
          title: lessonData.lesson.title,
          courseId: lessonData.course.id,
        }
        selectedCourseId.value = lessonData.course.id
        const created = await createConversation({
          title: `学习提问：${lessonData.lesson.title}`.slice(0, 28),
          courseId: lessonData.course.id,
        })
        conversations.value.unshift(created)
        activeConversationId.value = created.id
        messages.value = []
        inputContent.value = `我正在学习《${lessonData.lesson.title}》，请帮我通俗梳理一下这一章最关键的重点，并举一个实际例子。`
        return
      }
    }

    // 若从课程详情页跳转而来，预设对应课程上下文并新建会话
    if (queryCourseId && courseList.some((c) => c.id === queryCourseId)) {
      selectedCourseId.value = queryCourseId
      const targetCourse = courseList.find((c) => c.id === queryCourseId)
      const created = await createConversation({
        title: targetCourse ? `课程答疑：${targetCourse.title}`.slice(0, 28) : '新建学习对话',
        courseId: queryCourseId,
      })
      conversations.value.unshift(created)
      activeConversationId.value = created.id
      messages.value = []
      return
    }

    // 默认恢复最近一次历史会话（刷新页面后完整还原对话）
    if (convList.length > 0) {
      const latest = convList[0]!
      activeConversationId.value = latest.id
      selectedCourseId.value = latest.course_id ?? ''
      await loadMessagesForConversation(latest.id)
    }
  } catch (err) {
    initError.value = err instanceof Error ? err.message : '初始化 AI 助教失败，请重试。'
  } finally {
    initializing.value = false
  }
}

async function selectConversation(conv: Conversation) {
  if (sending.value) return
  activeConversationId.value = conv.id
  selectedCourseId.value = conv.course_id ?? ''
  // 切换至其他历史会话时清除临时章节上下文，避免串台
  if (activeLessonContext.value && activeLessonContext.value.courseId !== conv.course_id) {
    activeLessonContext.value = null
  }
  mobileHistoryOpen.value = false
  await loadMessagesForConversation(conv.id)
}

async function handleCreateNewConversation() {
  if (creatingConv.value || sending.value) return
  creatingConv.value = true
  chatError.value = ''
  lastFailedPrompt.value = ''
  try {
    const created = await createConversation({
      title: '新建学习对话',
      courseId: selectedCourseId.value || null,
    })
    conversations.value.unshift(created)
    activeConversationId.value = created.id
    messages.value = []
    mobileHistoryOpen.value = false
    toast.info('已新建对话窗口，你可以直接向 AI 助教提问')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '新建对话失败')
  } finally {
    creatingConv.value = false
  }
}

/** 切换关联课程上下文并同步保存到当前会话 */
async function handleCourseContextChange() {
  if (
    activeLessonContext.value &&
    activeLessonContext.value.courseId !== selectedCourseId.value
  ) {
    activeLessonContext.value = null
  }

  if (!activeConversationId.value) return
  try {
    const updated = await updateConversation(activeConversationId.value, {
      course_id: selectedCourseId.value || null,
    })
    const idx = conversations.value.findIndex((c) => c.id === updated.id)
    if (idx !== -1) {
      conversations.value[idx] = updated
    }
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '更新关联课程上下文失败')
  }
}

/** 清空当前会话中的全部历史消息 */
async function handleClearConversation() {
  if (!activeConversationId.value || clearingMessages.value || sending.value) return
  if (messages.value.length === 0) {
    toast.info('当前对话已是空的')
    return
  }

  clearingMessages.value = true
  chatError.value = ''
  lastFailedPrompt.value = ''
  try {
    await clearConversationMessages(activeConversationId.value)
    messages.value = []
    toast.success('已清空当前对话记录，你可以重新开始提问')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '清空对话失败')
  } finally {
    clearingMessages.value = false
  }
}

/** 删除指定历史会话 */
async function handleDeleteConversation(convId: string) {
  if (sending.value) return
  try {
    await deleteConversation(convId)
    conversations.value = conversations.value.filter((c) => c.id !== convId)

    if (activeConversationId.value === convId) {
      const nextConv = conversations.value[0] ?? null
      activeConversationId.value = nextConv?.id ?? ''
      selectedCourseId.value = nextConv?.course_id ?? ''
      if (nextConv) {
        await loadMessagesForConversation(nextConv.id)
      } else {
        messages.value = []
      }
    }
    toast.success('已删除该历史会话')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '删除会话失败')
  }
}

/**
 * 调用 AI 接口生成回答并写入 PostgreSQL messages 表
 * @param userQuestion 本次提问文本
 * @param historyBeforeQuestion 本次提问前的历史消息列表
 */
async function requestAiReplyAndPersist(
  conversationId: string,
  userQuestion: string,
  historyBeforeQuestion: Message[],
) {
  sending.value = true
  chatError.value = ''
  lastFailedPrompt.value = ''

  try {
    const historyPayload = historyBeforeQuestion.slice(-16).map((item) => ({
      role: item.role,
      content: item.content,
    }))

    const { reply } = await sendTutorChatWithAI({
      message: userQuestion,
      history: historyPayload,
      courseId: selectedCourseId.value || null,
      lessonId: activeLessonContext.value?.id || null,
    })

    const savedAssistantMsg = await createMessage({
      conversationId,
      role: 'assistant',
      content: reply,
    })
    messages.value.push(savedAssistantMsg)
    await scrollToBottom()
  } catch (err) {
    chatError.value =
      err instanceof Error ? err.message : 'AI 助教响应失败，请检查 ai-service 部署后重试。'
    lastFailedPrompt.value = userQuestion
  } finally {
    sending.value = false
  }
}

/** 发送用户消息并触发真实 AI 回答 */
async function handleSendMessage() {
  const text = inputContent.value.trim()
  if (!text || sending.value) return

  chatError.value = ''
  lastFailedPrompt.value = ''

  try {
    // 若还没有活跃会话，自动创建一条新会话并持久化
    if (!activeConversationId.value) {
      const created = await createConversation({
        title: text.length > 20 ? `${text.slice(0, 20)}...` : text,
        courseId: selectedCourseId.value || null,
      })
      conversations.value.unshift(created)
      activeConversationId.value = created.id
    } else if (activeConversation.value?.title === '新建学习对话') {
      // 首次提问时自动用问题前 20 字更新会话标题
      const autoTitle = text.length > 20 ? `${text.slice(0, 20)}...` : text
      const updated = await updateConversation(activeConversationId.value, { title: autoTitle })
      const idx = conversations.value.findIndex((c) => c.id === updated.id)
      if (idx !== -1) conversations.value[idx] = updated
    }

    const convId = activeConversationId.value
    const historyBefore = [...messages.value]

    // 1. 先持久化保存用户提问到 messages 表
    const savedUserMsg = await createMessage({
      conversationId: convId,
      role: 'user',
      content: text,
    })
    messages.value.push(savedUserMsg)
    inputContent.value = ''
    await scrollToBottom()

    // 2. 调用 AI 助教并将回答持久化保存
    await requestAiReplyAndPersist(convId, text, historyBefore)
  } catch (err) {
    chatError.value = err instanceof Error ? err.message : '发送消息失败，请重试。'
  }
}

/** AI 回答失败时直接重试，不重复写入用户的提问消息 */
async function handleRetryLastReply() {
  if (!activeConversationId.value || !lastFailedPrompt.value || sending.value) return
  const prompt = lastFailedPrompt.value
  // 去掉最后一条已保存的用户消息本身作为 history，避免重复发送同一条用户问题
  const historyBefore = messages.value.slice(0, -1)
  await requestAiReplyAndPersist(activeConversationId.value, prompt, historyBefore)
}

function handleQuickPrompt(promptText: string) {
  if (sending.value) return
  inputContent.value = promptText
  void handleSendMessage()
}

function handleTextareaKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    void handleSendMessage()
  }
}

onMounted(() => {
  void initializeAssistant()
})
</script>

<template>
  <div class="space-y-4">
    <!-- 1. 初始化加载 -->
    <StateLoading
      v-if="initializing"
      label="正在恢复你的 AI 助教历史会话..."
      hint="正在读取课程上下文与历史对话记录"
    />

    <!-- 2. 初始化错误 -->
    <StateError
      v-else-if="initError"
      title="AI 助教初始化失败"
      :message="initError"
      retry-label="重新加载"
      @retry="initializeAssistant"
    />

    <!-- 3. 双栏 AI 助教工作区 -->
    <div
      v-else
      class="ep-card grid h-[calc(100vh-11.5rem)] min-h-[560px] grid-cols-1 overflow-hidden lg:grid-cols-12"
    >
      <!-- ==================== 左侧栏：对话历史与新建对话 ==================== -->
      <aside
        class="flex-col border-r border-slate-200/80 bg-slate-50/70 lg:col-span-4 lg:flex xl:col-span-3"
        :class="mobileHistoryOpen ? 'flex' : 'hidden lg:flex'"
      >
        <div class="border-b border-slate-200/70 p-3.5">
          <button
            type="button"
            class="ep-btn-primary w-full !py-2 text-xs disabled:opacity-60"
            :disabled="creatingConv || sending"
            @click="handleCreateNewConversation"
          >
            <Loader2 v-if="creatingConv" class="h-4 w-4 animate-spin" />
            <MessageSquarePlus v-else class="h-4 w-4" />
            <span>{{ creatingConv ? '创建中...' : '新建对话' }}</span>
          </button>
        </div>

        <div class="flex-1 space-y-1 overflow-y-auto p-2.5">
          <p class="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            历史会话（{{ conversations.length }}）
          </p>

          <p
            v-if="conversations.length === 0"
            class="px-3 py-8 text-center text-xs leading-relaxed text-slate-400"
          >
            暂无历史会话，点击上方“新建对话”或直接在右侧提问即可自动保存
          </p>

          <div
            v-for="conv in conversations"
            :key="conv.id"
            class="group flex cursor-pointer items-start justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition"
            :class="
              conv.id === activeConversationId
                ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-indigo-200/80'
                : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
            "
            @click="selectConversation(conv)"
          >
            <div class="min-w-0 flex-1">
              <p class="truncate text-xs font-semibold">{{ conv.title }}</p>
              <div class="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                <BookOpen class="h-3 w-3 shrink-0" />
                <span class="truncate">{{ getCourseTitle(conv.course_id) }}</span>
              </div>
              <p class="mt-0.5 text-[10px] text-slate-400">
                {{ formatShortDateTime(conv.created_at) }}
              </p>
            </div>

            <button
              type="button"
              class="rounded p-1 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:bg-red-50 hover:text-red-500"
              title="删除会话"
              @click.stop="handleDeleteConversation(conv.id)"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <!-- ==================== 右侧栏：AI 对话窗口 ==================== -->
      <section
        class="flex flex-col bg-white lg:col-span-8 xl:col-span-9"
        :class="mobileHistoryOpen ? 'hidden lg:flex' : 'flex'"
      >
        <!-- 对话顶部工具栏 -->
        <header
          class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5"
        >
          <div class="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              class="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 lg:hidden"
              title="切换历史会话列表"
              @click="mobileHistoryOpen = !mobileHistoryOpen"
            >
              <PanelLeft class="h-4 w-4" />
            </button>

            <div class="min-w-0">
              <h2 class="truncate text-sm font-semibold text-slate-900">
                {{ activeConversation?.title ?? 'EduPilot AI 助教' }}
              </h2>
              <p class="text-[11px] text-slate-500">
                对话自动保存至数据库，刷新页面后完整恢复历史记录
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <!-- 关联真实课程上下文选择器 -->
            <select
              v-model="selectedCourseId"
              aria-label="选择关联课程上下文"
              class="max-w-[190px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              @change="handleCourseContextChange"
            >
              <option value="">不限课程上下文</option>
              <option v-for="c in courses" :key="c.id" :value="c.id">
                课程：{{ c.title }}
              </option>
            </select>

            <button
              type="button"
              class="ep-btn-secondary !px-2.5 !py-1.5 text-xs disabled:opacity-50"
              :disabled="clearingMessages || sending || messages.length === 0"
              title="清空当前会话消息并重新开始"
              @click="handleClearConversation"
            >
              <Loader2 v-if="clearingMessages" class="h-3.5 w-3.5 animate-spin" />
              <RotateCcw v-else class="h-3.5 w-3.5" />
              <span class="hidden sm:inline">清空对话</span>
            </button>
          </div>
        </header>

        <!-- 若携带了具体章节上下文，展示清晰提示标签 -->
        <div
          v-if="activeLessonContext"
          class="flex items-center justify-between gap-2 border-b border-indigo-100 bg-indigo-50/60 px-4 py-2 text-xs text-indigo-800 sm:px-5"
        >
          <div class="flex min-w-0 items-center gap-1.5">
            <FileText class="h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <span class="truncate">
              已关联章节上下文：<strong class="font-semibold">{{ activeLessonContext.title }}</strong>
            </span>
          </div>
          <button
            type="button"
            class="rounded p-0.5 text-indigo-500 hover:bg-indigo-100 hover:text-indigo-700"
            title="取消章节上下文关联"
            @click="activeLessonContext = null"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>

        <!-- 消息滚动展示区域 -->
        <div ref="messageListRef" class="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
          <!-- 切换会话加载消息中 -->
          <div
            v-if="loadingMessages"
            class="flex items-center justify-center gap-2 py-12 text-xs text-slate-500"
          >
            <Loader2 class="h-4 w-4 animate-spin text-indigo-600" />
            <span>正在加载历史消息...</span>
          </div>

          <!-- 空对话欢迎引导 -->
          <div
            v-else-if="messages.length === 0"
            class="mx-auto flex max-w-lg flex-col items-center justify-center py-12 text-center"
          >
            <div
              class="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70"
            >
              <BotMessageSquare class="h-6 w-6" />
            </div>
            <h3 class="mt-4 text-base font-semibold text-slate-900">
              随时向 EduPilot AI 助教提问
            </h3>
            <p class="mt-1.5 text-xs leading-relaxed text-slate-500">
              默认以初学者能理解的方式解释原因并附带案例。选择右上角课程后，助教将优先结合你的课程内容解答。
            </p>
          </div>

          <!-- 历史消息列表 -->
          <template v-else>
            <div
              v-for="msg in messages"
              :key="msg.id"
              class="flex gap-3"
              :class="msg.role === 'user' ? 'justify-end' : 'justify-start'"
            >
              <!-- AI 头像 -->
              <div
                v-if="msg.role === 'assistant'"
                class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-indigo-300 shadow-xs"
              >
                <Sparkles class="h-4 w-4" />
              </div>

              <!-- 气泡内容 -->
              <div
                class="max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[78%]"
                :class="
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-slate-200/90 bg-slate-50/70 text-slate-800'
                "
              >
                <p v-if="msg.role === 'user'" class="whitespace-pre-wrap text-sm leading-relaxed">
                  {{ msg.content }}
                </p>
                <MarkdownRenderer v-else :content="msg.content" compact />
              </div>
            </div>
          </template>

          <!-- AI 正在思考中状态 -->
          <div v-if="sending" class="flex items-start gap-3">
            <div
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-indigo-300"
            >
              <Loader2 class="h-4 w-4 animate-spin" />
            </div>
            <div
              class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500"
            >
              AI 助教正在结合课程上下文组织解答，请稍候...
            </div>
          </div>

          <!-- AI 调用异常内联错误与重试条 -->
          <div
            v-if="chatError"
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 text-xs text-red-700"
          >
            <div class="flex items-start gap-2">
              <AlertCircle class="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{{ chatError }}</span>
            </div>
            <button
              v-if="lastFailedPrompt"
              type="button"
              class="rounded-lg border border-red-200 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
              @click="handleRetryLastReply"
            >
              重试生成回答
            </button>
          </div>
        </div>

        <!-- 底部快捷提问 + 消息输入框 -->
        <div class="border-t border-slate-100 bg-slate-50/50 px-4 py-3.5 sm:px-5">
          <!-- 三个核心快捷提问按钮 -->
          <div class="mb-2.5 flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
              <Lightbulb class="h-3 w-3" />
              快捷提问：
            </span>
            <button
              v-for="item in quickPrompts"
              :key="item.label"
              type="button"
              :disabled="sending"
              class="rounded-full border border-indigo-200/80 bg-white px-3 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-50 disabled:opacity-50"
              @click="handleQuickPrompt(item.prompt)"
            >
              {{ item.label }}
            </button>
          </div>

          <!-- 输入与发送 -->
          <div class="flex items-end gap-2.5">
            <textarea
              v-model="inputContent"
              rows="2"
              maxlength="2000"
              placeholder="输入你的学习问题（Enter 发送，Shift + Enter 换行）..."
              class="ep-input flex-1 resize-none !bg-white"
              @keydown="handleTextareaKeydown"
            />
            <button
              type="button"
              class="ep-btn-primary h-[42px] shrink-0 px-4 disabled:opacity-60"
              :disabled="sending || !inputContent.trim()"
              @click="handleSendMessage"
            >
              <Loader2 v-if="sending" class="h-4 w-4 animate-spin" />
              <Send v-else class="h-4 w-4" />
              <span class="hidden sm:inline">发送</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
