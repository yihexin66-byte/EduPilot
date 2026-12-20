<script setup lang="ts" generic="T extends string = string">
import { Check, ChevronDown } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

export interface SelectOption<V extends string = string> {
  label: string
  value: V
}

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(
  defineProps<{
    modelValue: T
    options: readonly SelectOption<T>[]
    id?: string
    ariaLabel?: string
    placeholder?: string
    disabled?: boolean
    /** sm 用于工具栏/状态行等紧凑场景，md 用于表单与筛选条 */
    size?: 'sm' | 'md'
    /** 菜单相对触发器的水平对齐方式 */
    align?: 'left' | 'right'
  }>(),
  {
    id: undefined,
    ariaLabel: undefined,
    placeholder: '请选择',
    disabled: false,
    size: 'md',
    align: 'left',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: T]
  change: [value: T]
}>()

const open = ref(false)
const highlightedIndex = ref(-1)
const triggerRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLDivElement | null>(null)
const placement = ref<'bottom' | 'top'>('bottom')
const menuStyle = ref<Record<string, string>>({})

const selectedOption = computed(
  () => props.options.find((opt) => opt.value === props.modelValue) ?? null,
)

const selectedIndex = computed(() =>
  props.options.findIndex((opt) => opt.value === props.modelValue),
)

function updateMenuPosition() {
  const trigger = triggerRef.value
  if (!trigger) return

  const rect = trigger.getBoundingClientRect()
  if (rect.bottom < 0 || rect.top > window.innerHeight) {
    open.value = false
    return
  }

  const gap = 6
  const minWidth = Math.max(rect.width, props.size === 'sm' ? 124 : 136)
  const maxWidth = Math.min(300, window.innerWidth - 16)
  const estimatedHeight = Math.min(props.options.length * 38 + 12, 248)
  const spaceBelow = window.innerHeight - rect.bottom - gap
  const spaceAbove = rect.top - gap

  const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow
  placement.value = openUpward ? 'top' : 'bottom'

  const style: Record<string, string> = {
    minWidth: `${Math.min(minWidth, maxWidth)}px`,
    maxWidth: `${maxWidth}px`,
  }

  if (openUpward) {
    style.bottom = `${Math.max(8, window.innerHeight - rect.top + gap)}px`
  } else {
    style.top = `${Math.min(window.innerHeight - 40, rect.bottom + gap)}px`
  }

  if (props.align === 'right') {
    const rightOffset = Math.max(8, window.innerWidth - rect.right)
    style.right = `${rightOffset}px`
  } else {
    const maxLeft = Math.max(8, window.innerWidth - Math.min(minWidth, maxWidth) - 8)
    style.left = `${Math.max(8, Math.min(rect.left, maxLeft))}px`
  }

  menuStyle.value = style
}

function openMenu() {
  if (props.disabled || props.options.length === 0) return
  open.value = true
  highlightedIndex.value = selectedIndex.value >= 0 ? selectedIndex.value : 0
  void nextTick(() => {
    updateMenuPosition()
  })
}

function closeMenu(returnFocus = false) {
  if (!open.value) return
  open.value = false
  highlightedIndex.value = -1
  if (returnFocus) {
    triggerRef.value?.focus()
  }
}

function toggleMenu() {
  if (open.value) {
    closeMenu()
  } else {
    openMenu()
  }
}

function selectOption(option: SelectOption<T>) {
  const changed = option.value !== props.modelValue
  emit('update:modelValue', option.value)
  if (changed) {
    emit('change', option.value)
  }
  closeMenu(true)
}

function handleTriggerKeydown(event: KeyboardEvent) {
  if (props.disabled) return

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!open.value) {
      openMenu()
      return
    }
    const total = props.options.length
    if (total === 0) return
    const delta = event.key === 'ArrowDown' ? 1 : -1
    highlightedIndex.value = (highlightedIndex.value + delta + total) % total
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    if (!open.value) {
      openMenu()
    } else if (highlightedIndex.value >= 0 && props.options[highlightedIndex.value]) {
      selectOption(props.options[highlightedIndex.value]!)
    }
  } else if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    closeMenu(true)
  } else if (event.key === 'Tab' && open.value) {
    closeMenu()
  }
}

function handleDocumentPointerDown(event: MouseEvent) {
  const target = event.target as Node | null
  if (!target) return
  if (triggerRef.value?.contains(target) || menuRef.value?.contains(target)) return
  closeMenu()
}

function handleViewportScroll(event: Event) {
  const target = event.target as Node | null
  if (target && menuRef.value?.contains(target)) return
  updateMenuPosition()
}

function handleWindowResize() {
  updateMenuPosition()
}

function attachListeners() {
  document.addEventListener('mousedown', handleDocumentPointerDown)
  window.addEventListener('scroll', handleViewportScroll, true)
  window.addEventListener('resize', handleWindowResize)
}

function detachListeners() {
  document.removeEventListener('mousedown', handleDocumentPointerDown)
  window.removeEventListener('scroll', handleViewportScroll, true)
  window.removeEventListener('resize', handleWindowResize)
}

watch(open, (isOpen) => {
  if (isOpen) {
    attachListeners()
  } else {
    detachListeners()
  }
})

onBeforeUnmount(() => {
  detachListeners()
})
</script>

<template>
  <button
    v-bind="$attrs"
    :id="id"
    ref="triggerRef"
    type="button"
    role="combobox"
    :aria-label="ariaLabel"
    :aria-expanded="open"
    aria-haspopup="listbox"
    :disabled="disabled"
    class="ep-select-trigger group inline-flex items-center justify-between gap-2 text-left transition-all duration-180 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
    :class="[
      size === 'sm'
        ? 'h-8 rounded-[10px] px-2.5 text-xs font-medium'
        : 'h-[40px] rounded-[12px] px-3.5 text-xs font-medium',
      open ? 'ep-select-trigger--open' : '',
    ]"
    @click="toggleMenu"
    @keydown="handleTriggerKeydown"
  >
    <span class="min-w-0 flex-1 truncate" :class="selectedOption ? 'text-slate-800' : 'text-slate-400'">
      {{ selectedOption?.label ?? placeholder }}
    </span>
    <ChevronDown
      class="h-3.5 w-3.5 shrink-0 transition-transform duration-200"
      :class="open ? 'rotate-180 text-blue-600' : 'text-slate-400 group-hover:text-blue-500'"
    />
  </button>

  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      :enter-from-class="placement === 'top' ? 'opacity-0 scale-95 translate-y-1' : 'opacity-0 scale-95 -translate-y-1'"
      leave-active-class="transition duration-100 ease-in"
      :leave-to-class="placement === 'top' ? 'opacity-0 scale-95 translate-y-1' : 'opacity-0 scale-95 -translate-y-1'"
    >
      <div
        v-if="open"
        ref="menuRef"
        role="listbox"
        :style="menuStyle"
        class="ep-select-menu fixed z-[80] max-h-60 overflow-y-auto rounded-[16px] p-1.5"
        :class="placement === 'top' ? 'origin-bottom' : 'origin-top'"
      >
        <button
          v-for="(option, index) in options"
          :key="option.value"
          type="button"
          role="option"
          :aria-selected="option.value === modelValue"
          class="flex w-full items-center justify-between gap-2.5 rounded-[10px] px-3 py-2 text-left text-xs transition-colors duration-120"
          :class="
            option.value === modelValue
              ? 'bg-gradient-to-r from-blue-50/95 via-[#ebf3ff] to-indigo-50/90 font-semibold text-blue-700 shadow-[inset_0_0_0_0.5px_rgba(37,99,235,0.16)]'
              : highlightedIndex === index
                ? 'bg-slate-100/90 font-medium text-slate-900'
                : 'font-medium text-slate-700 hover:bg-blue-50/60 hover:text-blue-700'
          "
          @mouseenter="highlightedIndex = index"
          @click="selectOption(option)"
        >
          <span class="truncate">{{ option.label }}</span>
          <Check
            v-if="option.value === modelValue"
            class="h-3.5 w-3.5 shrink-0 text-blue-600"
          />
        </button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.ep-select-trigger {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.92) 0%, rgba(240, 247, 255, 0.78) 100%);
  border: 1px solid rgba(168, 194, 240, 0.72);
  box-shadow:
    0 3px 10px -4px rgba(29, 78, 216, 0.12),
    inset 0 1px 0.5px rgba(255, 255, 255, 0.85);
}

.ep-select-trigger:hover:not(:disabled) {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(235, 244, 255, 0.86) 100%);
  border-color: rgba(96, 165, 250, 0.82);
  box-shadow:
    0 6px 16px -6px rgba(37, 99, 235, 0.18),
    inset 0 1px 0.5px rgba(255, 255, 255, 0.95);
}

.ep-select-trigger:focus-visible,
.ep-select-trigger--open {
  background: rgba(255, 255, 255, 0.98);
  border-color: var(--ep-border-focus);
  box-shadow:
    0 0 0 3px rgba(37, 99, 235, 0.16),
    0 6px 18px -6px rgba(37, 99, 235, 0.18);
}

.ep-select-menu {
  background: linear-gradient(
    165deg,
    rgba(255, 255, 255, 0.96) 0%,
    rgba(244, 249, 255, 0.92) 100%
  );
  backdrop-filter: blur(24px) saturate(190%);
  -webkit-backdrop-filter: blur(24px) saturate(190%);
  box-shadow:
    0 18px 40px -10px rgba(29, 78, 216, 0.22),
    0 4px 14px -4px rgba(15, 23, 42, 0.08),
    0 0 0 1px rgba(168, 194, 240, 0.5),
    inset 0 1px 0.5px rgba(255, 255, 255, 0.95);
}
</style>
