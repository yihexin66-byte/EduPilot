import { onBeforeUnmount, onMounted, type Ref } from 'vue'

/**
 * Liquid Glass 液态玻璃材质增强（移植自 krishviramgama.vercel.app 底部 tabbar 的实现）
 * 1. Chromium 下：canvas 生成圆角矩形边缘位移贴图 + SVG feDisplacementMap，实现玻璃倒角边缘的真实折射
 * 2. 精细指针设备下：顶部柔光高光随鼠标以弹簧阻尼跟随
 */
interface LiquidGlassOptions {
  radius?: number
  bezel?: number
  strength?: number
  shine?: boolean
}

const SVG_NS = 'http://www.w3.org/2000/svg'
let filterSeq = 0
let svgHost: SVGSVGElement | null = null

function supportsRefraction() {
  const brands =
    (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData
      ?.brands ?? []
  return (
    brands.some((b) => /Chromium/.test(b.brand)) &&
    CSS.supports('backdrop-filter', 'url(#a) blur(1px)')
  )
}

function getSvgHost() {
  if (!svgHost) {
    svgHost = document.createElementNS(SVG_NS, 'svg')
    svgHost.setAttribute('aria-hidden', 'true')
    svgHost.setAttribute('width', '0')
    svgHost.setAttribute('height', '0')
    svgHost.style.position = 'absolute'
    document.body.append(svgHost)
  }
  return svgHost
}

/** 生成圆角矩形倒角区域的法线位移贴图（R=X 位移，G=Y 位移） */
function buildDisplacementMap(w: number, h: number, radius: number, bezel: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const img = ctx.createImageData(w, h)
  const hw = w / 2
  const hh = h / 2
  const r = Math.min(radius, hw, hh)

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - hw
      const py = y + 0.5 - hh
      const qx = Math.abs(px) - (hw - r)
      const qy = Math.abs(py) - (hh - r)
      const ox = Math.max(qx, 0)
      const oy = Math.max(qy, 0)
      const len = Math.hypot(ox, oy)
      const inside = -(len + Math.min(Math.max(qx, qy), 0) - r)
      let dx = 0
      let dy = 0
      if (inside > 0 && inside < bezel) {
        let nx: number
        let ny: number
        if (qx > 0 && qy > 0 && len > 0) {
          nx = ox / len
          ny = oy / len
        } else if (qx > qy) {
          nx = 1
          ny = 0
        } else {
          nx = 0
          ny = 1
        }
        const t = 1 - inside / bezel
        const f = t * t
        dx = -nx * Math.sign(px || 1) * f
        dy = -ny * Math.sign(py || 1) * f
      }
      const i = (y * w + x) * 4
      img.data[i] = 128 + dx * 127
      img.data[i + 1] = 128 + dy * 127
      img.data[i + 2] = 128
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL()
}

/** 临界阻尼弹簧（与参考站点一致的 response 参数手感） */
function createSpring(initial: number, response: number, onUpdate: (v: number) => void) {
  let value = initial
  let velocity = 0
  let target = initial
  let raf = 0
  let last = 0
  const k = (2 * Math.PI / response) ** 2
  const c = (4 * Math.PI) / response

  const step = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now
    const sub = dt / 4
    for (let i = 0; i < 4; i++) {
      const acc = -k * (value - target) - c * velocity
      velocity += acc * sub
      value += velocity * sub
    }
    if (Math.abs(velocity) < 1 && Math.abs(value - target) < 0.1) {
      value = target
      velocity = 0
      raf = 0
      onUpdate(value)
      return
    }
    onUpdate(value)
    raf = requestAnimationFrame(step)
  }

  return {
    set(v: number) {
      target = v
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(step)
      }
    },
    stop() {
      cancelAnimationFrame(raf)
      raf = 0
    },
  }
}

export function useLiquidGlass(
  target: Ref<HTMLElement | null>,
  { radius = 28, bezel = 14, strength = 28, shine = true }: LiquidGlassOptions = {},
) {
  const cleanups: (() => void)[] = []

  onMounted(() => {
    const el = target.value
    if (!el) return

    // 1. 边缘折射滤镜
    if (supportsRefraction()) {
      const id = `ep-liquid-glass-${++filterSeq}`
      const filter = document.createElementNS(SVG_NS, 'filter')
      filter.setAttribute('id', id)
      filter.setAttribute('color-interpolation-filters', 'sRGB')
      filter.innerHTML = `<feImage result="map" x="0" y="0" preserveAspectRatio="none"></feImage>
        <feDisplacementMap in="SourceGraphic" in2="map" scale="${strength}" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap>`
      getSvgHost().append(filter)
      const feImage = filter.querySelector('feImage') as SVGFEImageElement

      let sizeKey = ''
      const update = () => {
        const w = Math.round(el.offsetWidth)
        const h = Math.round(el.offsetHeight)
        if (!w || !h || `${w}x${h}` === sizeKey) return
        sizeKey = `${w}x${h}`
        feImage.setAttribute('width', String(w))
        feImage.setAttribute('height', String(h))
        feImage.setAttribute('href', buildDisplacementMap(w, h, radius, bezel))
        el.style.setProperty('--glass-refraction', `url(#${id})`)
      }
      update()
      const ro = new ResizeObserver(update)
      ro.observe(el)
      cleanups.push(() => {
        ro.disconnect()
        filter.remove()
        el.style.removeProperty('--glass-refraction')
      })
    }

    // 2. 鼠标跟随柔光
    const shineEl = el.querySelector<HTMLElement>(':scope > .ep-glass-shine')
    if (shine && shineEl && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const restX = () => el.offsetWidth * 0.3
      const sx = createSpring(restX(), 0.6, (v) => shineEl.style.setProperty('--shine-x', `${v}px`))
      const sy = createSpring(0, 0.6, (v) => shineEl.style.setProperty('--shine-y', `${v}px`))
      shineEl.style.setProperty('--shine-x', `${restX()}px`)

      const onMove = (e: PointerEvent) => {
        const rect = el.getBoundingClientRect()
        sx.set(e.clientX - rect.left)
        sy.set(Math.min(e.clientY - rect.top, rect.height * 0.4))
        shineEl.style.setProperty('--shine-opacity', '0.8')
      }
      const onLeave = () => {
        sx.set(restX())
        sy.set(0)
        shineEl.style.removeProperty('--shine-opacity')
      }
      el.addEventListener('pointermove', onMove)
      el.addEventListener('pointerleave', onLeave)
      cleanups.push(() => {
        el.removeEventListener('pointermove', onMove)
        el.removeEventListener('pointerleave', onLeave)
        sx.stop()
        sy.stop()
      })
    }
  })

  onBeforeUnmount(() => {
    cleanups.forEach((fn) => fn())
  })
}
