import { create } from "zustand"

/*
  The console's two switches: the CRT effects (scanlines, flicker, the channel roll) and the sounds.
  CRT effects start on, unless the visitor asks the system for less motion; sounds start off, the
  polite default. Both are remembered in this browser.
*/

const KEY = "openwell_console_fx"

interface Fx {
  crt: boolean
  sound: boolean
}

const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

function read(): Fx {
  const fallback = { crt: !reduced(), sound: false }
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Fx> | null
    return { crt: typeof v?.crt === "boolean" ? v.crt : fallback.crt, sound: typeof v?.sound === "boolean" ? v.sound : fallback.sound }
  } catch {
    return fallback
  }
}

interface FxState extends Fx {
  set: (patch: Partial<Fx>) => void
}

export const useConsoleFx = create<FxState>((set, get) => ({
  ...read(),
  set: (patch) => {
    set(patch)
    const { crt, sound } = get()
    try {
      localStorage.setItem(KEY, JSON.stringify({ crt, sound }))
    } catch {
      // storage blocked: the switch lasts for this page
    }
  },
}))

/* ─── Sounds, made on the spot with Web Audio: no files to load. ─── */

let ctx: AudioContext | null = null
function audio(): AudioContext | null {
  if (!useConsoleFx.getState().sound) return null
  try {
    ctx ??= new AudioContext()
    if (ctx.state === "suspended") void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

/** A burst of filtered noise: the body of a click or a thud. */
function noise(a: AudioContext, at: number, length: number, freq: number, gain: number, type: BiquadFilterType = "bandpass") {
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * length), a.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
  const src = a.createBufferSource()
  src.buffer = buffer
  const filter = a.createBiquadFilter()
  filter.type = type
  filter.frequency.value = freq
  const g = a.createGain()
  g.gain.value = gain
  src.connect(filter).connect(g).connect(a.destination)
  src.start(at)
}

/** A falling tone: the low part of a thump. */
function tone(a: AudioContext, at: number, from: number, to: number, length: number, gain: number, type: OscillatorType = "sine") {
  const o = a.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(from, at)
  o.frequency.exponentialRampToValueAtTime(to, at + length)
  const g = a.createGain()
  g.gain.setValueAtTime(gain, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  o.connect(g).connect(a.destination)
  o.start(at)
  o.stop(at + length + 0.02)
}

export const sounds = {
  /** A key going down. */
  click() {
    const a = audio()
    if (!a) return
    noise(a, a.currentTime, 0.035, 2600, 0.35)
    tone(a, a.currentTime, 900, 500, 0.03, 0.05, "square")
  },
  /** A floppy pushed into the drive: a slide, then a chunk. */
  floppy() {
    const a = audio()
    if (!a) return
    const t = a.currentTime
    noise(a, t, 0.12, 1200, 0.12)
    noise(a, t + 0.13, 0.08, 380, 0.6, "lowpass")
    tone(a, t + 0.13, 140, 60, 0.12, 0.35)
    noise(a, t + 0.24, 0.03, 3000, 0.25)
  },
  /** The tube's degauss: a deep thump with a fading hum. */
  degauss() {
    const a = audio()
    if (!a) return
    const t = a.currentTime
    tone(a, t, 110, 40, 0.5, 0.5)
    tone(a, t, 60, 58, 0.9, 0.12, "sawtooth")
    noise(a, t, 0.18, 200, 0.5, "lowpass")
  },
  /** A short burst of static, for a channel change. */
  static() {
    const a = audio()
    if (!a) return
    noise(a, a.currentTime, 0.18, 1800, 0.18)
  },
}
