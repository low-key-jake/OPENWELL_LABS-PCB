import { flushSync } from "react-dom"
import { create } from "zustand"
import { LEGACY_THEME_KEY, THEME_IDS, THEME_KEY } from "./themeScript"

/** One of the website's five finishes. */
export type ThemeId = (typeof THEME_IDS)[number]
/** A finish, or "system": light or dark as the OS is. */
export type ThemePref = "system" | ThemeId
/** What the canvas paints with: every finish but light is dark underneath. */
export type Scheme = "light" | "dark"

export interface ThemeMeta {
  id: ThemeId
  name: string
  tagline: string
  /** Colours for the floppy labels and swatches. */
  bg: string
  ink: string
  accent: string
}

/** The Openwell Labs website's finishes, same names and colours. */
export const THEMES: readonly ThemeMeta[] = [
  { id: "light", name: "Light", tagline: "Paper & ink", bg: "#f3f4f6", ink: "#0b0c0e", accent: "#7c5cff" },
  { id: "dark", name: "Dark", tagline: "Graphite", bg: "#0b0c0f", ink: "#eceef3", accent: "#b9a6ff" },
  { id: "solder", name: "Solder Mask", tagline: "Green FR-4 & gold", bg: "#092821", ink: "#f3e9d2", accent: "#e6b556" },
  { id: "blueprint", name: "Blueprint", tagline: "Drafting table", bg: "#0f2a55", ink: "#eaf3ff", accent: "#6dc0fa" },
  { id: "powered", name: "Powered On", tagline: "Live signal", bg: "#0c0e12", ink: "#e6fffb", accent: "#2adfc3" },
]

const media = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null)
const isId = (v: unknown): v is ThemeId => typeof v === "string" && (THEME_IDS as readonly string[]).includes(v)

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY) ?? localStorage.getItem(LEGACY_THEME_KEY)
    return isId(v) ? v : "system"
  } catch {
    return "system"
  }
}

const systemTheme = (): ThemeId => (media()?.matches ? "dark" : "light")
const resolve = (pref: ThemePref): ThemeId => (pref === "system" ? systemTheme() : pref)
const schemeOf = (theme: ThemeId): Scheme => (theme === "light" ? "light" : "dark")

function apply(theme: ThemeId) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = schemeOf(theme)
}

interface ThemeState {
  pref: ThemePref
  /** The finish showing. */
  theme: ThemeId
  /** The canvas's light or dark. */
  scheme: Scheme
  /** Change the finish; with `origin`, the new one spreads out from that point as on the website. */
  setPref: (pref: ThemePref, origin?: { x: number; y: number }) => void
}

export const useTheme = create<ThemeState>((set) => {
  const pref = readPref()
  const theme = resolve(pref)
  apply(theme)
  const commit = (pref: ThemePref) => {
    try {
      if (pref === "system") {
        localStorage.removeItem(THEME_KEY)
        localStorage.removeItem(LEGACY_THEME_KEY)
      } else localStorage.setItem(THEME_KEY, pref)
    } catch {
      // storage blocked; the choice lasts for this page only
    }
    const theme = resolve(pref)
    apply(theme)
    set({ pref, theme, scheme: schemeOf(theme) })
  }
  return {
    pref,
    theme,
    scheme: schemeOf(theme),
    setPref: (pref, origin) => {
      const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
      const same = resolve(pref) === document.documentElement.dataset.theme
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      if (same || !doc.startViewTransition || reduce) return commit(pref)
      const x = origin?.x ?? window.innerWidth / 2
      const y = origin?.y ?? window.innerHeight / 2
      const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
      const style = document.documentElement.style
      style.setProperty("--reveal-x", `${x}px`)
      style.setProperty("--reveal-y", `${y}px`)
      style.setProperty("--reveal-r", `${r}px`)
      doc.startViewTransition(() => flushSync(() => commit(pref)))
    },
  }
})

/** Follow the OS setting, and changes made in another tab or the compare page's frames. */
export function watchTheme() {
  const sync = () => {
    const pref = readPref()
    const theme = resolve(pref)
    apply(theme)
    useTheme.setState({ pref, theme, scheme: schemeOf(theme) })
  }
  const mq = media()
  mq?.addEventListener("change", sync)
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_KEY || e.key === LEGACY_THEME_KEY || e.key === null) sync()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    mq?.removeEventListener("change", sync)
    window.removeEventListener("storage", onStorage)
  }
}
