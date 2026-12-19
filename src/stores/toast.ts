import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface ToastItem {
  id: number
  type: ToastType
  message: string
}

/**
 * 全局轻量消息提示（Toast）状态管理
 * 让每个按钮点击和表单提交都有明确、即时的反馈
 */
export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([])
  let nextId = 1

  function show(message: string, type: ToastType = 'info', durationMs = 3200) {
    const id = nextId++
    items.value.push({ id, type, message })

    window.setTimeout(() => {
      dismiss(id)
    }, durationMs)
  }

  function dismiss(id: number) {
    items.value = items.value.filter((item) => item.id !== id)
  }

  return {
    items,
    show,
    dismiss,
    success: (msg: string) => show(msg, 'success'),
    error: (msg: string) => show(msg, 'error', 4200),
    info: (msg: string) => show(msg, 'info'),
    warning: (msg: string) => show(msg, 'warning', 3600),
  }
})
