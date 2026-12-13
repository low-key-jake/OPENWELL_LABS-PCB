import { useEffect, useState, type RefObject } from "react"

interface Cable {
  d: string
  colour: string
}

/**
 * Cables from the monitor's underside down into the modules on the desk, sagging under their own
 * weight. Measured from the elements themselves, so they follow the layout as it reflows; drawn
 * behind the modules, so each plugs in under its module's top edge. Only where the desk is one row.
 */
export function DeskCables({ root, monitor, modules }: { root: RefObject<HTMLElement | null>; monitor: RefObject<HTMLElement | null>; modules: RefObject<(HTMLElement | null)[]> }) {
  const [cables, setCables] = useState<Cable[]>([])
  const [box, setBox] = useState({ w: 0, h: 0 })

  useEffect(() => {
    const rootEl = root.current
    if (!rootEl) return
    const measure = () => {
      const r = rootEl.getBoundingClientRect()
      const m = monitor.current?.getBoundingClientRect()
      const mods = (modules.current ?? []).filter((x): x is HTMLElement => !!x).map((x) => x.getBoundingClientRect())
      setBox({ w: r.width, h: r.height })
      // One row of modules under the monitor, or no cables: stacked on a phone they would cross the page.
      if (!m || mods.length < 2 || mods.some((b) => Math.abs(b.top - mods[0].top) > 4) || mods[0].top < m.bottom) return setCables([])
      const colours = ["#1c1f23", "#1c1f23", "#55663a", "#1c1f23", "#8a2a24"]
      const plugs = mods.length
      setCables(
        mods.map((b, i) => {
          // leave the monitor spread along its underside, land on the module's top
          const sx = m.left + m.width * (0.2 + (0.6 * i) / Math.max(1, plugs - 1)) - r.left
          const sy = m.bottom - r.top - 6
          const ex = b.left + b.width * (i % 2 ? 0.72 : 0.3) - r.left
          const ey = b.top - r.top + 10
          const drop = ey - sy
          const sag = Math.min(46, Math.abs(ex - sx) * 0.18 + 14)
          return {
            d: `M ${sx} ${sy} C ${sx} ${sy + drop * 0.55 + sag}, ${ex} ${ey - drop * 0.9 + sag}, ${ex} ${ey}`,
            colour: colours[i % colours.length],
          }
        }),
      )
    }
    measure()
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure)
    ro?.observe(rootEl)
    window.addEventListener("resize", measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [root, monitor, modules])

  if (!cables.length) return null
  return (
    <svg aria-hidden className="pointer-events-none absolute left-0 top-0 z-0" width={box.w} height={box.h}>
      {cables.map((c, i) => (
        <g key={i} fill="none" strokeLinecap="round">
          <path d={c.d} stroke="rgba(0,0,0,0.35)" strokeWidth={8} transform="translate(2 5)" />
          <path d={c.d} stroke="#0d0f11" strokeWidth={7.5} />
          <path d={c.d} stroke={c.colour} strokeWidth={5} />
          <path d={c.d} stroke="rgba(255,255,255,0.16)" strokeWidth={1.4} transform="translate(-1 -1)" />
        </g>
      ))}
    </svg>
  )
}
