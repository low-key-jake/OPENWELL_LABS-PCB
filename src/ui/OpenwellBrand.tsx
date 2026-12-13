import type { CSSProperties } from "react"

/*
  The Openwell Labs logo, from the website's artwork: the circuit-node roundel and the OPENWELL /
  LABS wordmark. Both are alpha masks painted in the current text colour, so they sit in any finish.
  The files travel with the editor (bundled), so a host needs nothing in its public folder.
*/
const MARK = new URL("./brand/openwell-mark-alpha.png", import.meta.url).href
const WORDMARK = new URL("./brand/openwell-wordmark.png", import.meta.url).href

const masked = (url: string): CSSProperties => ({
  backgroundColor: "currentColor",
  WebkitMask: `url("${url}") center / contain no-repeat`,
  mask: `url("${url}") center / contain no-repeat`,
})

/** The roundel: a filled circle with six circuit traces around a hub. Square; size it with h-/w- classes. */
export function OpenwellMark({ className = "size-[20px]" }: { className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 ${className}`} style={masked(MARK)} />
}

/** The OPENWELL / LABS wordmark (about 4:1). `compact` is the top bar's size. */
export function OpenwellWordmark({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span
      role="img"
      aria-label="Openwell Labs"
      className={`inline-block shrink-0 ${className ?? (compact ? "h-[20px] w-[79px]" : "h-[24px] w-[95px]")}`}
      style={{ ...masked(WORDMARK), aspectRatio: "1123 / 285" }}
    />
  )
}
