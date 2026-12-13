import { useEffect, useRef, useState } from "react"
import { OpenwellMark, OpenwellWordmark } from "../ui/OpenwellBrand"

/**
 * The retro "Connecting" screen a new design opens behind: a tube full of rolling colour static,
 * a chunky progress bar, a burst of noise, the Openwell Labs mark, and the tube switching off into
 * the editor. It reports `onDone` once it has played and `ready` is true (the project exists), so a
 * slow save holds it on the last frame rather than cutting it short. A click or a key skips ahead.
 */

const SEGMENTS = 12
/** When each phase starts, in ms. */
const TIMES = { connect: 0, noise: 1050, logo: 1300, leave: 1950 } as const
const QUICK = { connect: 0, noise: 200, logo: 250, leave: 550 } as const

type Phase = "connect" | "noise" | "logo" | "leave"

const css = (name: string, fallback: string) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

/** Rolling horizontal colour static, painted small and scaled up so every row is a fat scanline. */
function Static({ loud }: { loud: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const loudRef = useRef(loud)
  loudRef.current = loud
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    const W = 96
    const H = 72
    canvas.width = W
    canvas.height = H
    const hot = css("--ow-hot", "#7c5cff")
    const phos = css("--ow-phosphor", "#c4b3ff")
    // The video's warm second colour; the finishes keep their own as the first.
    const warm = "#ff7a3d"
    let raf = 0
    let t = 0
    const draw = () => {
      t += 1
      const loud = loudRef.current
      for (let y = 0; y < H; y++) {
        // Slow bands rolling down, with a little noise per row and a lot when loud.
        const band = Math.sin((y + t * 0.9) * 0.23) + Math.sin((y - t * 0.4) * 0.071) * 0.8
        const jitter = Math.random() * (loud ? 1.6 : 0.5)
        const v = band + jitter
        ctx.fillStyle = v > 0.9 ? warm : v > 0.1 ? hot : v > -0.7 ? phos : hot
        ctx.globalAlpha = 0.55 + Math.random() * 0.25 + (loud ? 0.2 : 0)
        ctx.fillRect(0, y, W, 1)
        // Short bright tears along the row.
        const tears = loud ? 6 : 2
        for (let i = 0; i < tears; i++) {
          if (Math.random() > 0.5) continue
          ctx.fillStyle = Math.random() > 0.5 ? warm : "#ffffff"
          ctx.globalAlpha = Math.random() * (loud ? 0.7 : 0.25)
          ctx.fillRect(Math.random() * W, y, 3 + Math.random() * 18, 1)
        }
      }
      ctx.globalAlpha = 1
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" style={{ imageRendering: "pixelated" }} />
}

export function ConnectingBuffer({ name, ready, onDone }: { name: string; ready: boolean; onDone: () => void }) {
  const quick = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  const times = quick ? QUICK : TIMES
  const [phase, setPhase] = useState<Phase>("connect")
  const [filled, setFilled] = useState(0)
  const [skipped, setSkipped] = useState(false)
  const done = useRef(false)

  // The phases, on a clock; a skip jumps to the logo.
  useEffect(() => {
    if (skipped) {
      setFilled(SEGMENTS)
      setPhase((p) => (p === "leave" ? p : "logo"))
      return
    }
    const timers = [
      window.setTimeout(() => setPhase("noise"), times.noise),
      window.setTimeout(() => setPhase("logo"), times.logo),
    ]
    // The bar fills in uneven steps, as a real one does.
    let at = 0
    const steps: number[] = []
    for (let i = 1; i <= SEGMENTS; i++) {
      at += (times.noise - 120) / SEGMENTS + (Math.random() - 0.5) * 70
      steps.push(window.setTimeout(() => setFilled(i), Math.min(at, times.noise - 60)))
    }
    return () => [...timers, ...steps].forEach(clearTimeout)
  }, [skipped, times])

  // Leave once the logo has had its moment and the project is there.
  useEffect(() => {
    if (phase !== "logo" || !ready) return
    const hold = skipped ? 260 : times.leave - times.logo
    const t = window.setTimeout(() => setPhase("leave"), hold)
    return () => clearTimeout(t)
  }, [phase, ready, skipped, times])

  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone
  useEffect(() => {
    if (phase !== "leave" || done.current) return
    const t = window.setTimeout(() => {
      done.current = true
      onDoneRef.current()
    }, 300)
    return () => clearTimeout(t)
  }, [phase])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        setSkipped(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const pct = Math.round((filled / SEGMENTS) * 100)

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={phase === "connect" ? `Connecting, ${pct}%` : `Opening ${name}`}
      onClick={() => setSkipped(true)}
      className={`ow-buffer fixed inset-0 z-[80] flex cursor-pointer items-center justify-center bg-black p-[4vmin] ${phase === "leave" ? "is-leaving" : ""}`}
    >
      <div className="ow-buffer-tube relative aspect-[4/3] max-h-full w-full max-w-[min(1100px,calc((100vh-8vmin)*4/3))] overflow-hidden rounded-[6%/8%] bg-black shadow-[0_0_80px_-10px_var(--ow-glow)]">
        <Static loud={phase === "noise"} />
        {/* the glass: scanlines, curve and a highlight */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              "repeating-linear-gradient(180deg, rgba(0,0,0,0.28) 0 2px, transparent 2px 4px), radial-gradient(130% 120% at 50% 50%, transparent 55%, rgba(0,0,0,0.75) 100%), linear-gradient(170deg, rgba(255,255,255,0.08), transparent 30%)",
          }}
        />

        {phase === "connect" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-[3%]">
            <div className="font-tech text-[clamp(22px,4.4vmin,46px)] font-[600] tracking-[0.06em] text-white [text-shadow:0_0_12px_rgba(255,255,255,0.6),2px_0_0_rgba(255,60,120,0.5),-2px_0_0_rgba(60,200,255,0.5)]">
              Connecting
            </div>
            <div className="flex h-[clamp(16px,3vmin,30px)] w-[38%] gap-[2%] border-2 border-white/90 p-[3px] shadow-[0_0_12px_rgba(255,255,255,0.45)]">
              {Array.from({ length: SEGMENTS }, (_, i) => (
                <span key={i} className={`h-full flex-1 transition-opacity duration-75 ${i < filled ? "bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]" : "opacity-0"}`} />
              ))}
            </div>
            <div className="font-tech text-[clamp(10px,1.5vmin,14px)] uppercase tracking-[0.3em] text-white/75">
              Link · OW-01 → {name}
            </div>
          </div>
        )}

        {(phase === "logo" || phase === "leave") && (
          <div className="ow-logo-in absolute inset-0 z-20 flex flex-col items-center justify-center bg-[radial-gradient(60%_55%_at_50%_50%,rgba(0,0,0,0.82),rgba(0,0,0,0.45)_70%,rgba(0,0,0,0.25))] text-white">
            <div className="flex items-center gap-[2.5vmin] drop-shadow-[0_0_16px_rgba(255,255,255,0.55)]">
              <OpenwellMark className="size-[clamp(48px,11vmin,120px)]" />
              <OpenwellWordmark className="h-[clamp(34px,7.6vmin,84px)] w-[clamp(134px,30vmin,331px)]" />
            </div>
            <div className="ow-cursor mt-[5%] font-tech text-[clamp(10px,1.5vmin,14px)] uppercase tracking-[0.24em] text-white/70">
              {ready ? `Loading ${name}` : "Building your board"}
            </div>
          </div>
        )}
      </div>
      <div className="pointer-events-none absolute bottom-4 left-0 right-0 text-center font-tech text-[11px] uppercase tracking-[0.3em] text-white/35">
        Click or press Enter to skip
      </div>
    </div>
  )
}
