import { useEffect, useRef } from "react"

/**
 * The screen's background: a radio signal, a glowing waveform across the middle of the tube in the
 * finish's phosphor colour. It hums quietly and flares when the station changes (`kick` changes),
 * so the screen feels tuned rather than switched. Still when `live` is false (CRT effects off, or
 * the visitor asks for less motion): one calm frame is drawn instead.
 */
export function ScreenSignal({ live, kick, tint }: { live: boolean; kick: unknown; /** The finish: a still frame is drawn again in its colour. */ tint: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const energy = useRef(0.6)

  // A change of station flares the signal.
  useEffect(() => {
    energy.current = 1.6
  }, [kick])

  useEffect(() => {
    const canvas = ref.current
    const g = canvas?.getContext("2d")
    if (!canvas || !g) return
    const style = () => getComputedStyle(canvas)
    const colour = () => style().getPropertyValue("--ow-phosphor").trim() || "#7dffea"
    /** Light on a dark tube adds up; dark pixels on the pale LCD multiply. */
    const blend = () => (style().getPropertyValue("--signal-blend").trim() === "multiply" ? "multiply" : "lighter") as GlobalCompositeOperation
    let raf = 0
    let t = 0
    let w = 0
    let h = 0
    const size = () => {
      const r = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = Math.max(1, Math.round(r.width))
      h = Math.max(1, Math.round(r.height))
      canvas.width = w * dpr
      canvas.height = h * dpr
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    size()
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(size)
    ro?.observe(canvas)

    const draw = () => {
      t += 1
      energy.current += (0.55 - energy.current) * 0.02
      const e = energy.current
      const c = colour()
      const mode = blend()
      const mid = h * 0.56
      g.clearRect(0, 0, w, h)
      g.globalCompositeOperation = mode

      // vertical spikes, densest in the middle, like the bars of a spectrum
      const bars = Math.floor(w / 4)
      for (let i = 0; i < bars; i++) {
        const x = (i / bars) * w
        const centre = 1 - Math.abs(x / w - 0.5) * 2
        const envelope = centre ** 1.5
        const wobble = Math.sin(i * 0.37 + t * 0.045) * Math.sin(i * 0.11 - t * 0.021)
        const amp = (Math.abs(wobble) * 0.7 + (live ? Math.random() * 0.3 : 0.15)) * envelope * h * 0.42 * e
        if (amp < 2) continue
        g.globalAlpha = 0.1 + envelope * 0.34
        g.fillStyle = c
        g.fillRect(x, mid - amp, 1.6, amp * 2)
      }

      // the carrier line, glowing
      g.globalAlpha = 1
      g.strokeStyle = c
      for (const [width, alpha] of [
        [12, 0.1],
        [5, 0.28],
        [1.8, 0.9],
      ] as const) {
        g.lineWidth = width
        g.globalAlpha = alpha
        g.beginPath()
        for (let x = 0; x <= w; x += 3) {
          const centre = 1 - Math.abs(x / w - 0.5) * 2
          const y = mid + Math.sin(x * 0.045 + t * 0.06) * Math.sin(x * 0.011 - t * 0.017) * centre ** 1.3 * 24 * e
          if (x === 0) g.moveTo(x, y)
          else g.lineTo(x, y)
        }
        g.stroke()
      }

      // a hot spot where the signal is strongest
      const glow = g.createRadialGradient(w / 2, mid, 0, w / 2, mid, w * 0.22)
      glow.addColorStop(0, c)
      glow.addColorStop(1, "transparent")
      g.globalAlpha = 0.18 * e
      g.fillStyle = glow
      g.fillRect(0, mid - w * 0.22, w, w * 0.44)

      g.globalAlpha = 1
      g.globalCompositeOperation = "source-over"
      if (live) raf = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(raf)
      ro?.disconnect()
    }
  }, [live, tint])

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 z-0 h-full w-full" />
}
