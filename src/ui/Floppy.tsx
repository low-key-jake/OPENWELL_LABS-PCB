import type { ThemeMeta } from "../store/themeStore"

/**
 * A 3.5" floppy in a finish's colours, as the website's theme picker draws them: case, metal
 * shutter, label. `size` is its width in pixels; it is a little taller than wide, as a real one is.
 */
export function Floppy({ t, size = 28, label = false }: { t: ThemeMeta; size?: number; label?: boolean }) {
  const h = Math.round(size * 1.05)
  return (
    <span
      aria-hidden
      className="relative block shrink-0 overflow-hidden"
      style={{
        width: size,
        height: h,
        borderRadius: Math.max(3, size * 0.08),
        background: `linear-gradient(160deg, ${t.bg} 0%, ${t.bg}d9 60%, ${t.bg} 100%)`,
        border: `1px solid ${t.accent}80`,
      }}
    >
      {/* shutter */}
      <span
        className="absolute top-0 rounded-b-[2px]"
        style={{ left: "22%", right: "22%", height: "34%", background: `linear-gradient(90deg, ${t.ink}40, ${t.ink}80 45%, ${t.ink}40)` }}
      >
        <span className="absolute rounded-[1px]" style={{ right: "18%", top: "18%", height: "58%", width: "22%", background: t.bg }} />
      </span>
      {/* label */}
      <span
        className="absolute flex flex-col justify-end overflow-hidden"
        style={{ left: "12%", right: "12%", bottom: "8%", height: "40%", borderRadius: Math.max(1.5, size * 0.04), background: t.ink, color: t.bg, padding: label ? "0 6%" : 0 }}
      >
        <span className="absolute inset-x-[10%] top-[16%] h-[10%] rounded-full" style={{ background: t.accent }} />
        {label && (
          <span className="font-tech block truncate pb-[8%] font-[700] uppercase leading-none" style={{ fontSize: Math.max(6, size * 0.11), letterSpacing: "0.08em" }}>
            {t.name}
          </span>
        )}
      </span>
      {/* holographic sheen */}
      <span className="ow-holo pointer-events-none absolute inset-0" />
    </span>
  )
}
