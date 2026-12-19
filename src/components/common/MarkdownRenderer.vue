<script setup lang="ts">
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { computed } from 'vue'

/**
 * 安全 Markdown 渲染组件
 * 安全要求：AI 生成的 Markdown 必须先转为 HTML 再经 DOMPurify 清洗，
 * 防止恶意脚本注入（XSS）或不安全 HTML 执行。
 */
const props = defineProps<{
  content: string
  /** 紧凑模式用于 AI 对话气泡，标准模式用于课程章节长文阅读 */
  compact?: boolean
}>()

// 配置 marked：支持 GitHub 风格换行和表格
marked.setOptions({
  breaks: true,
  gfm: true,
})

const safeHtml = computed(() => {
  const rawHtml = marked.parse(props.content || '', { async: false }) as string
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    // 额外显式禁用高风险嵌入与脚本标签，纵深防御 XSS
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
  })
})
</script>

<template>
  <!-- 经过 DOMPurify 清洗后的安全 HTML 渲染 -->
  <div
    class="ep-markdown"
    :class="compact ? 'ep-markdown-compact' : 'ep-markdown-article'"
    v-html="safeHtml"
  />
</template>

<style scoped>
.ep-markdown {
  color: #1e293b;
  word-break: break-word;
}

.ep-markdown-article {
  font-size: 0.9375rem;
  line-height: 1.8;
}

.ep-markdown-compact {
  font-size: 0.875rem;
  line-height: 1.65;
}

.ep-markdown :deep(h1),
.ep-markdown :deep(h2),
.ep-markdown :deep(h3) {
  color: #0f172a;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.ep-markdown-article :deep(h2) {
  margin-top: 1.75rem;
  margin-bottom: 0.75rem;
  padding-bottom: 0.4rem;
  border-bottom: 1px solid #e2e8f0;
  font-size: 1.2rem;
}

.ep-markdown-article :deep(h3) {
  margin-top: 1.25rem;
  margin-bottom: 0.5rem;
  font-size: 1.02rem;
}

.ep-markdown-compact :deep(h2),
.ep-markdown-compact :deep(h3) {
  margin-top: 0.75rem;
  margin-bottom: 0.35rem;
  font-size: 0.95rem;
}

.ep-markdown :deep(p) {
  margin: 0.65rem 0;
}

.ep-markdown :deep(p:first-child) {
  margin-top: 0;
}

.ep-markdown :deep(p:last-child) {
  margin-bottom: 0;
}

.ep-markdown :deep(ul),
.ep-markdown :deep(ol) {
  margin: 0.65rem 0;
  padding-left: 1.35rem;
}

.ep-markdown :deep(ul) {
  list-style-type: disc;
}

.ep-markdown :deep(ol) {
  list-style-type: decimal;
}

.ep-markdown :deep(li) {
  margin: 0.3rem 0;
}

.ep-markdown :deep(blockquote) {
  margin: 0.9rem 0;
  padding: 0.65rem 1rem;
  border-left: 3px solid #4f46e5;
  background-color: #eef2ff;
  border-radius: 0 0.5rem 0.5rem 0;
  color: #312e81;
  font-size: 0.9em;
}

.ep-markdown :deep(code) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.85em;
  background-color: #f1f5f9;
  color: #4338ca;
  padding: 0.12rem 0.35rem;
  border-radius: 0.35rem;
}

.ep-markdown :deep(pre) {
  margin: 0.9rem 0;
  padding: 0.95rem 1.1rem;
  overflow-x: auto;
  border-radius: 0.75rem;
  background-color: #0f172a;
  color: #e2e8f0;
  border: 1px solid #1e293b;
}

.ep-markdown :deep(pre code) {
  background-color: transparent;
  color: inherit;
  padding: 0;
  font-size: 0.82rem;
  line-height: 1.65;
}

.ep-markdown :deep(strong) {
  color: #0f172a;
  font-weight: 600;
}
</style>
