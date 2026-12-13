/**
 * Read by `themeScript` before first paint and by themeStore afterwards. The key and the five
 * finishes are the Openwell Labs website's, so the editor wears the same theme as the site.
 * `LEGACY_THEME_KEY` is where the editor kept its light/dark choice before; it is still honoured.
 */
export const THEME_KEY = "openwell_theme"
export const LEGACY_THEME_KEY = "theme"

/** The finishes, in the order the pickers show them. Every one but `light` paints the canvas dark. */
export const THEME_IDS = ["light", "dark", "solder", "blueprint", "powered"] as const

/**
 * Inline script for the host page's `<head>`, so the first paint already has the
 * right colours; src/store/themeStore.ts keeps it in sync afterwards.
 */
export const themeScript = `try {
  const ids = ${JSON.stringify(THEME_IDS)}
  let t = localStorage.getItem(${JSON.stringify(THEME_KEY)}) || localStorage.getItem(${JSON.stringify(LEGACY_THEME_KEY)})
  if (!ids.includes(t)) t = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
  document.documentElement.dataset.theme = t
  document.documentElement.style.colorScheme = t === "light" ? "light" : "dark"
} catch {}`
