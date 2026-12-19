/**
 * 常用格式化工具函数（已做空值、非法日期、NaN、Infinity 与负数边界防护）
 */

/** 将 ISO 时间格式化为简洁的日期时间，如 12-17 14:20 */
export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso || typeof iso !== 'string') return '--'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '--'
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${month}-${day} ${hours}:${minutes}`
}

/** 将 ISO 时间格式化为简洁日期，如 2026-12-17 */
export function formatDate(iso: string | null | undefined): string {
  if (!iso || typeof iso !== 'string') return '--'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '--'
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 将分钟数转为可读时长，如 1h 35m 或 45 分钟 */
export function formatMinutes(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return '0 分钟'
  const safeMinutes = Math.round(totalMinutes)
  const hours = Math.floor(safeMinutes / 60)
  const mins = safeMinutes % 60
  if (hours === 0) return `${mins} 分钟`
  if (mins === 0) return `${hours} 小时`
  return `${hours}h ${mins}m`
}

/** 提取昵称首字或前两位用于无头像时的文字头像 */
export function getInitials(name: string | null | undefined): string {
  const trimmed = typeof name === 'string' ? name.trim() : ''
  if (!trimmed) return 'EP'
  return trimmed.slice(0, 2).toUpperCase()
}
