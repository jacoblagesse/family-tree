// Drag, pinch, wheel and momentum for anything centered inside a stage.
// `state` is shared with the caller so the camera survives a re-render.
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function panzoom(stage, world, state, { min, max, onchange }) {
  const points = new Map()
  let frame,
    moved = false,
    start,
    speed = [0, 0],
    time = 0
  const paint = () => {
    world.style.transform = `translate(-50%,-50%) translate(${state.x}px,${state.y}px) scale(${state.z})`
    onchange?.(state)
  }
  const stop = () => cancelAnimationFrame(frame)
  const clamp = (z) => Math.min(max, Math.max(min, z))
  function around(z, clientX, clientY) {
    const box = stage.getBoundingClientRect()
    const cx = clientX - box.left - box.width / 2
    const cy = clientY - box.top - box.height / 2
    const f = clamp(z) / state.z
    return { x: cx - (cx - state.x) * f, y: cy - (cy - state.y) * f, z: state.z * f }
  }
  function set(next) {
    Object.assign(state, next)
    paint()
  }
  function fly(next, ms = 420) {
    stop()
    if (still()) return set(next)
    const from = { ...state },
      to = { ...state, ...next },
      begin = performance.now()
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - begin) / ms)),
        k = 1 - (1 - t) ** 3
      set({
        x: from.x + (to.x - from.x) * k,
        y: from.y + (to.y - from.y) * k,
        z: from.z * (to.z / from.z) ** k,
      })
      if (t < 1 && stage.isConnected) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }
  function zoom(f) {
    const box = stage.getBoundingClientRect()
    fly(around(state.z * f, box.left + box.width / 2, box.top + box.height / 2), 220)
  }
  const pinch = () => {
    const [a, b] = [...points.values()]
    return {
      gap: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
      mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    }
  }
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      stop()
      const unit = e.deltaMode === 1 ? 18 : 1
      set(around(state.z * Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY))
    },
    { passive: false },
  )
  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return
    stop()
    if (!points.size) moved = false
    points.set(e.pointerId, [e.clientX, e.clientY])
    start = [e.clientX, e.clientY]
    speed = [0, 0]
    if (points.size === 2) {
      moved = true
      for (const id of points.keys()) stage.setPointerCapture(id)
    }
  })
  stage.addEventListener('pointermove', (e) => {
    const last = points.get(e.pointerId)
    if (!last) return
    if (points.size === 2) {
      const before = pinch()
      points.set(e.pointerId, [e.clientX, e.clientY])
      const after = pinch()
      const next = around((state.z * after.gap) / before.gap, ...before.mid)
      next.x += after.mid[0] - before.mid[0]
      next.y += after.mid[1] - before.mid[1]
      return set(next)
    }
    // A small wobble is still a click on the person underneath.
    if (!moved && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 6) return
    if (!moved) {
      moved = true
      stage.setPointerCapture(e.pointerId)
    }
    const dx = e.clientX - last[0],
      dy = e.clientY - last[1]
    speed = [speed[0] * 0.6 + dx * 0.4, speed[1] * 0.6 + dy * 0.4]
    time = e.timeStamp
    points.set(e.pointerId, [e.clientX, e.clientY])
    set({ x: state.x + dx, y: state.y + dy })
  })
  function release(e) {
    if (!points.delete(e.pointerId) || points.size || !moved) return
    if (still() || e.timeStamp - time > 60 || Math.hypot(...speed) < 2) return
    const glide = () => {
      speed = speed.map((v) => v * 0.93)
      set({ x: state.x + speed[0], y: state.y + speed[1] })
      if (Math.hypot(...speed) > 0.3 && stage.isConnected)
        frame = requestAnimationFrame(glide)
    }
    frame = requestAnimationFrame(glide)
  }
  stage.addEventListener('pointerup', release)
  stage.addEventListener('pointercancel', release)
  stage.addEventListener(
    'click',
    (e) => {
      if (moved && e.detail) e.stopPropagation()
      moved = false
    },
    true,
  )
  paint()
  return { fly, set, zoom, stop }
}
