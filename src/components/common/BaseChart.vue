<script setup lang="ts">
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsCoreOption } from 'echarts/core'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

/**
 * 按需注册本项目实际使用的 ECharts 图表和组件（折线图、柱状图、坐标系、提示框），
 * 相比全量引入可减少超过 70% 的打包体积，提升页面首屏加载速度。
 */
echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, CanvasRenderer])

/**
 * 通用 ECharts 响应式图表组件
 * 自动监听容器尺寸变化（例如移动端/桌面端切换），并在销毁时释放实例防止内存泄漏。
 */
const props = defineProps<{
  option: EChartsCoreOption
  height?: string
}>()

const chartContainerRef = ref<HTMLElement | null>(null)
let chartInstance: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null

function initChart() {
  if (!chartContainerRef.value) return
  chartInstance = echarts.init(chartContainerRef.value)
  chartInstance.setOption(props.option, true)

  resizeObserver = new ResizeObserver(() => {
    chartInstance?.resize()
  })
  resizeObserver.observe(chartContainerRef.value)
}

watch(
  () => props.option,
  (newOption) => {
    if (chartInstance) {
      chartInstance.setOption(newOption, true)
    }
  },
  { deep: true },
)

onMounted(() => {
  initChart()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  chartInstance?.dispose()
  chartInstance = null
})
</script>

<template>
  <div
    ref="chartContainerRef"
    class="w-full"
    :style="{ height: height ?? '280px' }"
  />
</template>
