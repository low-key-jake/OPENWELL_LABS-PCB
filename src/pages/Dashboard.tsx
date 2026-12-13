import { ChevronLeft, ChevronRight, CircuitBoard, Copy, Download, Ellipsis, FileUp, FolderOpen, LayoutGrid, List, Loader2, Mail, Pencil, Plus, Search, Trash2, X } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react"
import { openProjectRoute } from "../App"
import { EXAMPLES, type Example } from "../model/examples"
import { createProject } from "../model/ops"
import type { Project } from "../model/types"
import { entriesFromDrop, entriesFromFiles, isProjectFileDrop } from "../kicadImport/dropped"
import { KicadImportDialog } from "../kicadImport/KicadImportDialog"
import { ACCEPTED_EXTENSIONS, FORMAT_NAMES, IMPORT_FORMATS, type DesignFormat } from "../kicadImport/formats"
import { useKicadImport } from "../kicadImport/useKicadImport"
import { THEMES, useTheme, type ThemePref } from "../store/themeStore"
import { Floppy } from "../ui/Floppy"
import { OpenwellMark, OpenwellWordmark } from "../ui/OpenwellBrand"
import {
  actionFailure,
  createStoredProject,
  downloadStoredProject,
  duplicateStoredProject,
  examplePreview,
  importProjectFile,
  projectPicture,
  removeStoredProject,
  renameStoredProject,
} from "../store/projectActions"
import type { ProjectStorage, StoredProjectSummary } from "../store/storage"
import { useUi } from "../store/uiStore"
import { Button, IconButton, useDismiss } from "../ui/controls"
import { LazyPreview } from "./BoardPreview"
import { ConnectingBuffer } from "./ConnectingBuffer"
import { sounds, useConsoleFx } from "./consoleFx"
import { DeskCables } from "./DeskCables"
import { ScreenSignal } from "./ScreenSignal"

function relativeTime(ts: number) {
  const s = Math.round((Date.now() - ts) / 1000)
  if (s < 60) return "just now"
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  if (d < 30) return `${d} d ago`
  return new Date(ts).toLocaleDateString()
}

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`
const partCount = (p: Project) => p.components.filter((c) => !c.ref.startsWith("#")).length
const boardSize = (p: Project) => `${Number(p.board.width.toFixed(1))} × ${Number(p.board.height.toFixed(1))} mm`

function ProjectPreview({ meta, storage }: { meta: StoredProjectSummary; storage: ProjectStorage }) {
  return <LazyPreview id={`${meta.id}@${meta.updatedAt}@${meta.thumbnail?.madeAt ?? 0}`} load={() => projectPicture(storage, meta)} className="h-full w-full animate-fade-in" />
}

const CARD =
  "flex flex-col rounded-[12px] border border-line bg-surface p-1.5 text-left transition-[border-color,box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:border-ink-3/60 hover:shadow-float"

function CardText({ title, detail, meta }: { title: string; detail: string; meta: string }) {
  return (
    <div className="px-1.5 pb-1 pt-2.5">
      <div className="ow-vt ow-hi truncate text-[21px] uppercase leading-none">{title}</div>
      <div className="mt-1.5 line-clamp-2 text-[12px] leading-[1.45] text-ink-2">{detail}</div>
      <div className="mt-1.5 text-[11.5px] tabular-nums text-ink-2">{meta}</div>
    </div>
  )
}

function BlankCard({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className={`group ${CARD}`}>
      <div className="flex aspect-[4/3] items-center justify-center rounded-[8px] border border-dashed border-line bg-chrome/50 transition-colors group-hover:border-ink-3 group-hover:bg-chrome">
        <span className="flex size-10 items-center justify-center rounded-full bg-surface text-ink-2 shadow-chip transition-colors group-hover:text-brand">
          <Plus size={20} />
        </span>
      </div>
      <CardText title="Blank project" detail="An empty schematic and a two-layer board." meta="Start from scratch" />
    </button>
  )
}

function ExampleCard({ example, onOpen }: { example: Example; onOpen: () => void }) {
  const p = example.project
  return (
    <button onClick={onOpen} className={`group ${CARD}`}>
      <div className="studio flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[8px] p-2.5 ring-1 ring-inset ring-white/[0.06]">
        <div className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.04]">
          <LazyPreview id={example.id} load={() => examplePreview(example)} />
        </div>
      </div>
      <CardText title={example.name} detail={example.description} meta={`${plural(partCount(p), "part")} · ${boardSize(p)}`} />
    </button>
  )
}

interface ProjectActions {
  open: () => void
  rename: () => void
  duplicate: () => void
  download: () => void
  remove: () => void
}

function MenuItem({ icon, danger = false, onClick, children }: { icon: ReactNode; danger?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      role="menuitem"
      onClick={onClick}
      className={`flex h-8 w-full items-center gap-2.5 rounded-[7px] px-2.5 text-left text-[13px] ${danger ? "text-danger hover:bg-danger-soft" : "text-ink hover:bg-chrome"}`}
    >
      <span className={danger ? "" : "text-ink-2"}>{icon}</span>
      {children}
    </button>
  )
}

function ProjectMenu({ name, actions }: { name: string; actions: ProjectActions }) {
  const [open, setOpen] = useState(false)
  // Near the bottom of the window the menu opens upwards, so it isn't cut off.
  const [up, setUp] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))
  const run = (fn: () => void) => () => {
    setOpen(false)
    fn()
  }
  return (
    <div ref={ref} className="relative shrink-0">
      <IconButton
        label={`More actions for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          setUp(e.currentTarget.getBoundingClientRect().bottom + 240 > window.innerHeight)
          setOpen(!open)
        }}
        className={`!h-7 !w-7 ${open ? "bg-chrome-2 !text-ink" : "!text-ink-3"}`}
      >
        <Ellipsis size={16} />
      </IconButton>
      {open && (
        <div
          role="menu"
          className={`absolute right-0 z-30 w-[208px] animate-pop-in rounded-[10px] border border-line bg-surface p-1 shadow-menu ${up ? "bottom-8 origin-bottom-right" : "top-8 origin-top-right"}`}
        >
          <MenuItem icon={<FolderOpen size={15} />} onClick={run(actions.open)}>
            Open
          </MenuItem>
          <MenuItem icon={<Pencil size={15} />} onClick={run(actions.rename)}>
            Rename
          </MenuItem>
          <MenuItem icon={<Copy size={15} />} onClick={run(actions.duplicate)}>
            Duplicate
          </MenuItem>
          <MenuItem icon={<Download size={15} />} onClick={run(actions.download)}>
            Download project file
          </MenuItem>
          <div className="mx-1 my-1 h-px bg-line" />
          <MenuItem icon={<Trash2 size={15} />} danger onClick={run(actions.remove)}>
            Delete…
          </MenuItem>
        </div>
      )}
    </div>
  )
}

/** In-place rename; Enter or leaving the field keeps the name, Escape drops it. */
function RenameField({ name, onDone }: { name: string; onDone: (name: string | null) => void }) {
  const [draft, setDraft] = useState(name)
  const cancelled = useRef(false)
  return (
    <input
      autoFocus
      aria-label="Rename project"
      className="field h-[22px] px-1.5 py-0 text-[13px] font-[650]"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => onDone(cancelled.current ? null : draft.trim() || null)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur()
        if (e.key === "Escape") {
          cancelled.current = true
          e.currentTarget.blur()
        }
      }}
    />
  )
}

interface ItemProps {
  meta: StoredProjectSummary
  storage: ProjectStorage
  renaming: boolean
  onRenamed: (name: string | null) => void
  actions: ProjectActions
  /** The project the console's tuner is on: marked, and scrolled into view. */
  tuned?: boolean
}

/** Keep the tuned project in view as the tuner moves. */
function useTunedInView(tuned: boolean | undefined) {
  const ref = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (tuned) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [tuned])
  return ref
}

const edited = (m: StoredProjectSummary) => `Edited ${relativeTime(m.updatedAt)}`

function ProjectCard({ meta, storage, renaming, onRenamed, actions, tuned }: ItemProps) {
  const ref = useTunedInView(tuned)
  return (
    <li ref={ref} data-tuned={tuned || undefined} className={`group flex flex-col rounded-[12px] border bg-surface p-1.5 transition-[border-color,box-shadow] duration-200 hover:border-ink-3/60 hover:shadow-float ${tuned ? "border-brand ring-2 ring-brand/40" : "border-line"}`}>
      <button onClick={actions.open} aria-label={`Open ${meta.name}`} className="studio flex aspect-[16/10] items-center justify-center overflow-hidden rounded-[8px] p-3 ring-1 ring-inset ring-white/[0.06]">
        <ProjectPreview meta={meta} storage={storage} />
      </button>
      <div className="flex items-start gap-1 pb-1 pl-1.5 pt-2">
        <div className="min-w-0 flex-1">
          {renaming ? (
            <RenameField name={meta.name} onDone={onRenamed} />
          ) : (
            <button onClick={actions.open} className="ow-vt ow-hi block max-w-full truncate text-left text-[20px] uppercase leading-none">
              {meta.name}
            </button>
          )}
          <div className="mt-1 truncate text-[12px] text-ink-2">
            {edited(meta)} · {plural(meta.componentCount, "part")}
          </div>
        </div>
        <ProjectMenu name={meta.name} actions={actions} />
      </div>
    </li>
  )
}

function ProjectRow({ meta, storage, renaming, onRenamed, actions, tuned }: ItemProps) {
  const ref = useTunedInView(tuned)
  return (
    <li ref={ref} data-tuned={tuned || undefined} className={`group flex items-center gap-4 px-3 py-2 hover:bg-hover ${tuned ? "bg-brand-soft shadow-[inset_3px_0_0_var(--color-brand)]" : ""}`}>
      <button onClick={actions.open} aria-label={`Open ${meta.name}`} className="studio flex h-11 w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-[6px] p-1">
        <ProjectPreview meta={meta} storage={storage} />
      </button>
      <div className="min-w-0 flex-1">
        {renaming ? (
          <RenameField name={meta.name} onDone={onRenamed} />
        ) : (
          <button onClick={actions.open} className="ow-vt ow-hi block max-w-full truncate text-left text-[20px] uppercase leading-none">
            {meta.name}
          </button>
        )}
        <div className="truncate text-[12px] text-ink-2">{meta.description || "No description"}</div>
      </div>
      <div className="mono hidden w-16 shrink-0 text-right text-[12px] text-ink-2 sm:block">{meta.componentCount}</div>
      <div className="hidden w-28 shrink-0 text-[12px] text-ink-2 md:block">{relativeTime(meta.updatedAt)}</div>
      <ProjectMenu name={meta.name} actions={actions} />
    </li>
  )
}

function ConfirmDelete({ meta, location, onCancel, onConfirm }: { meta: StoredProjectSummary; location: ProjectStorage["location"]; onCancel: () => void; onConfirm: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onCancel])
  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-detail"
        className="w-full max-w-[400px] animate-pop-in rounded-[var(--radius-panel)] border border-line bg-surface p-5 shadow-dialog"
      >
        <h2 id="delete-title" className="text-[15px] font-[650] text-ink">
          Delete “{meta.name}”?
        </h2>
        <p id="delete-detail" className="mt-1.5 text-[13px] text-ink-2">
          {location === "folder"
            ? "Its file is moved from your projects folder to the trash."
            : `${location === "account" ? "It is deleted from your account and can't be brought back." : "It is only saved in this browser, so it can't be brought back."} Download the project file first to keep a copy.`}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={onCancel}>Cancel</Button>
          <Button autoFocus variant="danger" onClick={onConfirm}>
            <Trash2 size={15} /> Delete project
          </Button>
        </div>
      </div>
    </div>
  )
}

/** A module on the desk: aged plastic, outline, screws and a stamped name. `plug` receives it, for the cables. */
function Module({
  title,
  children,
  className = "",
  led,
  plug,
}: {
  title: string
  children: ReactNode
  className?: string
  led?: ReactNode
  plug?: (el: HTMLElement | null) => void
}) {
  return (
    <section ref={plug} className={`ow-mod ow-plastic flex flex-col px-4 pb-4 pt-3.5 ${className}`} aria-label={title}>
      <span className="ow-screw left-1.5 top-1.5" />
      <span className="ow-screw right-1.5 top-1.5" />
      <span className="ow-screw bottom-1.5 left-1.5" />
      <span className="ow-screw bottom-1.5 right-1.5" />
      <div className="mb-3 flex items-center justify-between gap-2 px-2">
        <span className="ow-px text-[var(--label-2)]">{title}</span>
        {led}
      </div>
      {children}
    </section>
  )
}

type Channel = "new" | "mine"

const CHANNELS: { id: Channel; roman: string; name: string }[] = [
  { id: "new", roman: "I", name: "New design" },
  { id: "mine", roman: "II", name: "Projects" },
]

/** The disk rack: the website's five finishes as floppies. The one in the drive is what the screen shows. */
function DiskRack({ className = "", plug }: { className?: string; plug?: (el: HTMLElement | null) => void }) {
  const pref = useTheme((s) => s.pref)
  const theme = useTheme((s) => s.theme)
  const setPref = useTheme((s) => s.setPref)
  const loaded = THEMES.find((t) => t.id === theme) ?? THEMES[0]
  const load = (p: ThemePref, e: { clientX: number; clientY: number }) => {
    if (p !== pref) sounds.floppy()
    setPref(p, { x: e.clientX, y: e.clientY })
  }
  return (
    <Module title="Drive A · Screen finish" led={<span className="ow-led green is-on" />} className={className} plug={plug}>
      <div className="ow-lcd mb-3 flex h-[46px] items-center gap-2.5 overflow-hidden px-2.5">
        <span key={loaded.id} className="ow-insert flex min-w-0 items-center gap-2.5">
          <Floppy t={loaded} size={26} />
          <span className="min-w-0">
            <span className="ow-vt block truncate text-[21px] uppercase leading-none">{loaded.name}</span>
            <span className="ow-vt block truncate text-[16px] leading-none opacity-75">{pref === "system" ? "AUTO · FOLLOWS SYSTEM" : `${loaded.tagline} · 1.44MB`}</span>
          </span>
        </span>
      </div>
      <div role="radiogroup" aria-label="Screen finish" className="ow-well flex items-end justify-between gap-1 px-2 pb-2.5 pt-3">
        {THEMES.map((t) => {
          const on = pref === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${t.name} finish`}
              title={`${t.name}: ${t.tagline}`}
              onClick={(e) => load(t.id, e)}
              className={`relative flex justify-center transition-transform duration-200 ${on ? "-translate-y-2" : "hover:-translate-y-1"}`}
            >
              <Floppy t={t} size={32} />
              <span className={`ow-led absolute -bottom-2 !h-[5px] !w-3 ${on ? "is-on green" : "!border-0 !bg-transparent"}`} />
            </button>
          )
        })}
        <button
          type="button"
          role="radio"
          aria-checked={pref === "system"}
          aria-pressed={pref === "system"}
          aria-label="Follow the system theme"
          title="Auto: follow the system"
          onClick={(e) => load("system", e)}
          className="ow-key ow-px flex h-[30px] items-center justify-center px-1.5 !text-[10px]"
        >
          Auto
        </button>
      </div>
    </Module>
  )
}

/** A small labelled toggle on the monitor's chin: a rocker and its LED. */
function ChinSwitch({ label, on, onChange, hint }: { label: string; on: boolean; onChange: (on: boolean) => void; hint: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={hint} title={hint} onClick={() => onChange(!on)} className="flex items-center gap-2">
      <span className={`ow-led ${on ? "is-on green" : ""}`} />
      <span className="ow-px !text-[10px] text-[var(--label-2)]">{label}</span>
      <span className="ow-rocker relative flex h-[18px] w-[32px]">
        <span className={`absolute top-[3px] h-[12px] w-[13px] rounded-[2px] bg-[var(--case-hi)] shadow-[inset_-1px_-1px_0_var(--case-dk)] ${on ? "left-[16px]" : "left-[3px]"}`} />
      </span>
    </button>
  )
}

/** The desk lamp clamped above the top right corner, with the beam it throws towards the monitor. */
function DeskLamp() {
  return (
    <div aria-hidden className="ow-lamp hidden xl:block">
      <div className="ow-lamp-beam" />
      <svg viewBox="0 0 300 200" width="300" height="200" className="absolute inset-0 z-[2]">
        {/* the arm, from the clamp off the top edge down to the shade */}
        <g stroke="#1b1d1b" strokeWidth="9" strokeLinecap="round" fill="none">
          <path d="M 268 -10 L 246 64 L 182 40" />
        </g>
        <g stroke="#6f7062" strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M 268 -10 L 246 64 L 182 40" />
        </g>
        <circle cx="246" cy="64" r="8" fill="#2f322f" stroke="#1b1d1b" strokeWidth="3" />
        <circle cx="246" cy="64" r="2.5" fill="#a8a493" />
        {/* the shade, tipped down towards the screen */}
        <g transform="rotate(32 170 44)">
          <path d="M 150 30 L 190 30 L 214 74 L 126 74 Z" fill="#c8392f" stroke="#2f322f" strokeWidth="3" strokeLinejoin="round" />
          <path d="M 150 30 L 190 30 L 196 42 L 144 42 Z" fill="#87231c" />
          <path d="M 158 36 L 164 36 L 150 70 L 142 70 Z" fill="rgba(255,255,255,0.18)" />
          <rect x="160" y="20" width="20" height="12" rx="2" fill="#2f322f" />
          {/* the bulb's glow under the rim */}
          <ellipse className="ow-lamp-bulb" cx="170" cy="76" rx="40" ry="7" fill="#ffe6b0" />
          <ellipse className="ow-lamp-bulb" cx="170" cy="78" rx="62" ry="16" fill="rgba(255,220,150,0.25)" />
        </g>
      </svg>
    </div>
  )
}

/** A tiny pixel-art cloud for the screen's sky. */
function PixelCloud({ className = "" }: { className?: string }) {
  const rows = ["..XXX....", ".XXXXX.XX", "XXXXXXXXX", ".XXXXXXX."]
  return (
    <svg viewBox="0 0 9 4" className={`ow-cloud ${className}`} shapeRendering="crispEdges" aria-hidden>
      {rows.flatMap((r, y) => [...r].map((c, x) => (c === "X" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="none" stroke="currentColor" strokeWidth="0.18" /> : null)))}
    </svg>
  )
}

/** The screen's mascot: a little chip on its legs, blinking now and then. Our own character. */
function ChipMascot() {
  return (
    <svg viewBox="0 0 16 14" className="h-[44px] w-[50px]" shapeRendering="crispEdges" aria-hidden>
      <g fill="currentColor">
        {/* legs */}
        {[3, 6, 9, 12].map((x) => (
          <rect key={`t${x}`} x={x} y="0" width="1" height="2" />
        ))}
        {[3, 6, 9, 12].map((x) => (
          <rect key={`b${x}`} x={x} y="11" width="1" height="2" />
        ))}
        {/* body */}
        <rect x="1" y="2" width="14" height="9" opacity="0.9" />
      </g>
      {/* face */}
      <g fill="var(--screen-bg)">
        <rect x="5" y="5" width="2" height="2">
          <animate attributeName="height" values="2;2;0.3;2" keyTimes="0;0.92;0.96;1" dur="4s" repeatCount="indefinite" />
        </rect>
        <rect x="9" y="5" width="2" height="2">
          <animate attributeName="height" values="2;2;0.3;2" keyTimes="0;0.92;0.96;1" dur="4s" repeatCount="indefinite" />
        </rect>
        <rect x="6" y="8" width="4" height="1" />
        <rect x="2" y="3" width="1" height="1" />
      </g>
    </svg>
  )
}

/** The clock for the front panel's read-out. */
function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

const two = (n: number) => String(n).padStart(2, "0")

export function Dashboard({ storage }: { storage: ProjectStorage }) {
  const [projects, setProjects] = useState<StoredProjectSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  /** The station the tuner is on: an index into the projects showing, once the tuner is used. */
  const [station, setStation] = useState<number | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<StoredProjectSummary | null>(null)
  const [dropping, setDropping] = useState(false)
  /** The channel the screen shows; until the projects are known, it follows whether there are any. */
  const [channel, setChannel] = useState<Channel | null>(null)
  /** A new design on its way: the connecting buffer plays while it is made, then the editor opens. */
  const [launch, setLaunch] = useState<{ name: string; id: string | null } | null>(null)
  const [busy, setBusy] = useState(false)
  /** Counts saves seen on the disk, so the DISK light blinks once for each. */
  const [saves, setSaves] = useState(0)
  const view = useUi((s) => s.settings.projectsView)
  const theme = useTheme((s) => s.theme)
  const fx = useConsoleFx()
  const fileRef = useRef<HTMLInputElement>(null)
  const kicadRef = useRef<HTMLInputElement>(null)
  const kicad = useKicadImport(storage)
  const now = useClock()
  const deskRef = useRef<HTMLDivElement>(null)
  const monitorRef = useRef<HTMLDivElement>(null)
  const plugs = useRef<(HTMLElement | null)[]>([])
  const plug = (i: number) => (el: HTMLElement | null) => {
    plugs.current[i] = el
  }
  /** The tool the design picker was opened for, which the import is told. */
  const designFormat = useRef<DesignFormat | undefined>(undefined)
  const pickDesign = (format: DesignFormat) => {
    const input = kicadRef.current
    if (!input) return
    designFormat.current = format
    input.accept = (IMPORT_FORMATS.find((f) => f.id === format)?.extensions ?? ACCEPTED_EXTENSIONS).join(",")
    input.click()
  }
  const searchRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)

  useEffect(() => {
    let first = true
    return storage.watchList(
      (list) => {
        setProjects(list)
        // Every change after the first reading is something written to the disk.
        if (!first) setSaves((n) => n + 1)
        first = false
      },
      () =>
        setError(
          storage.location === "folder"
            ? "Couldn't read your projects folder. Check that it is still there."
            : "Couldn't load your projects. Check your connection and reload the page.",
        ),
    )
  }, [storage])

  // The tube's degauss as the console powers up (heard only once sound is on and the browser allows it).
  useEffect(() => {
    sounds.degauss()
  }, [])

  const shownChannel: Channel = channel ?? (projects?.length ? "mine" : "new")

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const all = projects ?? []
    return q ? all.filter((m) => `${m.name}\n${m.description}`.toLowerCase().includes(q)) : all
  }, [projects, query])

  const tunedIndex = station === null || shown.length === 0 ? null : Math.min(station, shown.length - 1)
  const tunedProject = tunedIndex === null ? null : shown[tunedIndex]

  /** Run a dashboard action, turning its failure into the error line. */
  const attempt = (doing: string, action: () => Promise<unknown>) => {
    setError(null)
    setBusy(true)
    action()
      .catch((e: unknown) => setError(actionFailure(e, doing, storage.location)))
      .finally(() => setBusy(false))
  }

  const importFile = (file: File) => attempt("import the project", async () => openProjectRoute(await importProjectFile(storage, file)))

  /** Make the project behind the connecting buffer; the buffer opens it when it has played. */
  const launchDesign = (project: Project, name: string, doing: string) => {
    if (launch) return
    setError(null)
    setLaunch({ name, id: null })
    createStoredProject(storage, project).then(
      (id) => setLaunch({ name, id }),
      (e: unknown) => {
        setLaunch(null)
        setError(actionFailure(e, doing, storage.location))
      },
    )
  }

  const newProject = () => launchDesign(createProject(), "Blank board", "create the project")

  /** Each click on an example makes a new project from it. */
  const openExample = (e: Example) => launchDesign(e.project, e.name, "open the example")

  const tune = (c: Channel) => {
    if (c !== shownChannel) sounds.static()
    setChannel(c)
  }

  /** Type on the tuner: the screen goes to the projects and the first match is tuned in. */
  const typeQuery = (q: string) => {
    setQuery(q)
    setChannel("mine")
    setStation(q.trim() ? 0 : null)
  }
  /** Step the tuner to the next or previous project. */
  const seek = (step: number) => {
    if (!shown.length) return
    setChannel("mine")
    setStation((s) => (s === null ? (step > 0 ? 0 : shown.length - 1) : (Math.min(s, shown.length - 1) + step + shown.length) % shown.length))
  }
  const clearTuner = () => {
    setQuery("")
    setStation(null)
  }

  // The front panel's keys: N for a new design, 1 and 2 for the channels, / for the tuner.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || launch) return
      if (e.target instanceof Element && e.target.closest("input, textarea, [contenteditable], [role=menu], [role=dialog], [role=alertdialog]")) return
      if (e.key === "/") {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault()
        newProject()
      } else if (e.key === "1") tune("new")
      else if (e.key === "2") tune("mine")
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const actionsFor = (m: StoredProjectSummary): ProjectActions => ({
    open: () => openProjectRoute(m.id),
    rename: () => setRenaming(m.id),
    duplicate: () => attempt("duplicate the project", () => duplicateStoredProject(storage, m)),
    download: () => attempt("download the project", () => downloadStoredProject(storage, m)),
    remove: () => setDeleting(m),
  })

  const renamed = (m: StoredProjectSummary) => (name: string | null) => {
    setRenaming(null)
    if (!name || name === m.name) return
    attempt("rename the project", () => renameStoredProject(storage, m, name))
  }

  const cancelDelete = useCallback(() => setDeleting(null), [])
  const confirmDelete = () => {
    if (!deleting) return
    const { id } = deleting
    setDeleting(null)
    attempt("delete the project", () => removeStoredProject(storage, id))
  }

  const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes("Files")

  const where = storage.location === "account" ? "Account" : storage.location === "folder" ? "This computer" : "This browser"
  const count = projects?.length ?? 0
  const setView = (projectsView: "grid" | "list") => useUi.getState().updateSettings({ projectsView })
  const live = fx.crt

  // Olive, red, cream and mustard: the console's own colours, nothing new.
  const importKeys: { id: string; name: string; colour: string; onClick: () => void }[] = [
    { id: "project", name: "Project", colour: "green", onClick: () => fileRef.current?.click() },
    ...IMPORT_FORMATS.map((f, i) => ({ id: f.id, name: FORMAT_NAMES[f.id], colour: ["red", "", "yellow"][i] ?? "", onClick: () => pickDesign(f.id) })),
  ]

  const storageNote =
    storage.location === "account"
      ? "Projects are saved to your account as you work."
      : storage.location === "folder"
        ? "Projects are saved as you work, each a file in your projects folder on this computer."
        : "Projects are saved in this browser. Download a project file to back one up."

  const diskLed = <span key={saves} className={`ow-led ${busy || launch ? "is-on yellow blinking" : saves ? "is-on yellow blink" : ""}`} title="Disk: blinks when something is saved" />

  // ─── the monitor ───
  const monitor = (
    <div ref={monitorRef} className="ow-monitor ow-plastic ow-scuffs relative z-[1] flex min-h-[540px] min-w-0 flex-1 flex-col p-3.5 sm:p-5 xl:min-h-0">
      <span className="ow-screw left-2.5 top-2.5" />
      <span className="ow-screw right-2.5 top-2.5" />
      <div className="ow-tube-ring flex min-h-0 flex-1 flex-col p-2.5">
        <div data-fx={live ? "on" : "off"} className="ow-crt ow-power-on flex min-h-0 flex-1 flex-col">
          <ScreenSignal live={live} kick={`${shownChannel}:${tunedIndex}`} tint={theme} />

          {/* the handset's status line: signal, channel, mail (projects), clock, battery */}
          <div className="ow-vt flex items-center gap-3 px-4 pt-3 sm:px-6 text-[17px] leading-none text-ink-2">
            <span className="flex items-end gap-[2px]" aria-hidden>
              {[4, 7, 10, 13].map((hgt, i) => (
                <span key={hgt} className={`w-[3px] ${i < Math.min(4, 1 + count) ? "bg-current" : "bg-current opacity-25"}`} style={{ height: hgt }} />
              ))}
            </span>
            <span className="flex items-center gap-1" title={`${count} saved projects`}>
              <Mail size={14} strokeWidth={2.2} /> {two(count)}
            </span>
            <span className="flex-1" />
            <PixelCloud className="hidden h-[14px] w-[32px] text-ink-3 sm:block" />
            <PixelCloud className="hidden h-[10px] w-[23px] -translate-y-1 text-ink-3 sm:block" />
            <span className="flex-1" />
            <span className="tabular-nums">
              {two(now.getHours())}:{two(now.getMinutes())}
            </span>
            <span className="flex items-center gap-[1px]" aria-hidden>
              <span className="flex h-[11px] w-[22px] items-center gap-[1px] border-[1.5px] border-current p-[1px]">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-full flex-1 bg-current" />
                ))}
              </span>
              <span className="h-[5px] w-[2px] bg-current" />
            </span>
          </div>

          {/* the picture's own top line: the channel, and what the tuner is on */}
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 pb-3 pt-2 sm:px-6">
            <div role="tablist" aria-label="Channel" className="flex flex-wrap items-center gap-1">
              {CHANNELS.map((c) => (
                <button
                  key={c.id}
                  role="tab"
                  type="button"
                  aria-selected={shownChannel === c.id}
                  onClick={() => tune(c.id)}
                  className={`ow-vt whitespace-nowrap rounded-[4px] px-2 py-0.5 text-[17px] uppercase sm:px-2.5 sm:text-[20px] leading-tight transition-colors ${shownChannel === c.id ? "bg-brand text-on-brand [text-shadow:none]" : "text-ink-3 hover:text-ink"}`}
                >
                  CH {c.roman} · {c.name}
                  {c.id === "mine" && count > 0 && <span className="ml-1.5 opacity-70">{two(count)}</span>}
                </button>
              ))}
            </div>
            <span className="flex-1" />
            {shownChannel === "mine" && query.trim() && (
              <span className="flex items-center gap-1.5 rounded-full border border-line-2 py-0.5 pl-2.5 pr-1 text-[12px] text-ink-2">
                <Search size={12} /> Tuned to “{query.trim()}” · {shown.length}
                <button type="button" aria-label="Clear the search" onClick={clearTuner} className="flex size-5 items-center justify-center rounded-full hover:bg-hover hover:text-ink">
                  <X size={12} />
                </button>
              </span>
            )}
            {shownChannel === "new" && <span className="hidden text-[12px] text-ink-2 2xl:inline">Templates are routed, poured and open as your own copy.</span>}
          </div>

          {error && (
            <div role="alert" className="mx-6 mt-3 flex items-center gap-3 rounded-[8px] border border-danger/40 bg-danger-soft py-2 pl-3.5 pr-1.5 text-[13px] text-danger [text-shadow:none]">
              <span className="flex-1">{error}</span>
              <IconButton label="Dismiss" onClick={() => setError(null)} className="!h-7 !w-7 !text-danger hover:!bg-danger/10">
                <X size={15} />
              </IconButton>
            </div>
          )}

          <div className="relative min-h-0 flex-1">
            {live && <div key={`burst-${shownChannel}`} className="ow-burst" />}
            <div key={shownChannel} role="tabpanel" className={`${live ? "ow-roll" : "ow-fade"} absolute inset-0 overflow-y-auto px-6 pb-6 pt-5 scroll-thin`}>
              {shownChannel === "new" ? (
                <>
                  <h1 className="ow-vt ow-hi text-[34px] uppercase leading-none">Start a new design</h1>
                  <p className="mt-1.5 text-[12.5px] text-ink-2">
                    Draw the schematic, lay out and route the board, and export Gerbers, all {storage.location === "folder" ? "on your computer" : "in the browser"}.
                  </p>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <BlankCard onClick={newProject} />
                    {EXAMPLES.map((e) => (
                      <ExampleCard key={e.id} example={e} onOpen={() => openExample(e)} />
                    ))}
                  </div>
                </>
              ) : projects === null ? (
                <div className="flex h-full items-center justify-center gap-2 text-[13px] text-ink-2">
                  <Loader2 size={15} className="animate-spin" /> <span className="ow-cursor ow-vt text-[20px] uppercase">Reading disk</span>
                </div>
              ) : projects.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
                  <span className="flex size-12 items-center justify-center rounded-full border border-line-2 text-brand">
                    <CircuitBoard size={22} />
                  </span>
                  <p className="ow-vt ow-hi mt-4 text-[26px] uppercase leading-none">No signal</p>
                  <p className="mt-2 max-w-[46ch] text-[12.5px] text-ink-2">
                    Nothing saved yet. Press the red button for a blank board, or switch to channel I for a template. KiCad, Altium and EAGLE designs come in through the import keys.
                  </p>
                  <Button variant="primary" className="mt-5 [text-shadow:none]" onClick={() => tune("new")}>
                    Switch to CH I · New design
                  </Button>
                </div>
              ) : shown.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <p className="ow-vt ow-hi text-[26px] uppercase leading-none">Static</p>
                  <p className="mt-2 text-[12.5px] text-ink-2">No project matches “{query.trim()}”.</p>
                  <Button className="mt-4 [text-shadow:none]" onClick={clearTuner}>
                    Clear the tuner
                  </Button>
                </div>
              ) : view === "grid" ? (
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
                  {shown.map((m, i) => (
                    <ProjectCard key={m.id} meta={m} storage={storage} renaming={renaming === m.id} onRenamed={renamed(m)} actions={actionsFor(m)} tuned={i === tunedIndex} />
                  ))}
                </ul>
              ) : (
                <div className="rounded-[10px] border border-line bg-surface">
                  <div className="flex items-center gap-4 border-b border-line px-3 py-2 text-[11.5px] font-[600] text-ink-2">
                    <span className="w-[68px] shrink-0" />
                    <span className="flex-1">Name</span>
                    <span className="hidden w-16 shrink-0 text-right sm:block">Parts</span>
                    <span className="hidden w-28 shrink-0 md:block">Edited</span>
                    <span className="w-7 shrink-0" />
                  </div>
                  <ul className="divide-y divide-line">
                    {shown.map((m, i) => (
                      <ProjectRow key={m.id} meta={m} storage={storage} renaming={renaming === m.id} onRenamed={renamed(m)} actions={actionsFor(m)} tuned={i === tunedIndex} />
                    ))}
                  </ul>
                </div>
              )}
            </div>
            {/* the mascot, keeping the corner company */}
            <div className="pointer-events-none absolute bottom-2 right-4 hidden text-ink-3 opacity-70 md:block">
              <ChipMascot />
            </div>
          </div>

          {/* the handset's soft keys: each label says what the key under it does */}
          <div className="ow-softkeys ow-vt flex items-center justify-between px-6 py-2 text-[20px] leading-none">
            <button type="button" onClick={newProject} className="lowercase text-ink hover:underline">
              new
            </button>
            <span className="truncate px-3 uppercase text-ink-3">{shownChannel === "new" ? "templates" : tunedProject ? tunedProject.name : `${two(shown.length)} on air`}</span>
            {shownChannel === "mine" && query.trim() ? (
              <button type="button" onClick={clearTuner} className="lowercase text-ink hover:underline">
                clear
              </button>
            ) : (
              <button type="button" onClick={() => tune(shownChannel === "new" ? "mine" : "new")} className="lowercase text-ink hover:underline">
                {shownChannel === "new" ? "mine" : "new"}
              </button>
            )}
          </div>
        </div>
      </div>
      {/* the chin: maker's plate, model sticker, vents and the switches */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-2 pt-3.5">
        <OpenwellMark className="size-[20px] text-[var(--label)]" />
        <OpenwellWordmark className="h-[16px] w-[63px] text-[var(--label)]" />
        <span className="ow-sticker ow-px hidden px-1.5 py-1 !text-[8.5px] leading-tight md:block">
          Model OW-01
          <br />
          <span className="opacity-70">S/N 1984-0412</span>
        </span>
        <span className="ow-vents hidden h-[14px] w-[90px] lg:block" />
        <span className="flex-1" />
        <ChinSwitch label="CRT FX" on={fx.crt} onChange={(crt) => fx.set({ crt })} hint={fx.crt ? "CRT effects on: scanlines, flicker and the channel roll. Turn off" : "CRT effects off. Turn on"} />
        <ChinSwitch
          label="Sound"
          on={fx.sound}
          onChange={(sound) => {
            fx.set({ sound })
            if (sound) sounds.degauss()
          }}
          hint={fx.sound ? "Sounds on. Mute" : "Sounds muted. Turn on"}
        />
        <span className="flex items-center gap-2">
          <span className="ow-px !text-[10px] text-[var(--label-2)]">Pwr</span>
          <span className="ow-led is-on green breathe" title="Power" />
        </span>
      </div>
    </div>
  )

  return (
    <div
      data-scroll-root
      className="ow-console h-full overflow-y-auto scroll-thin"
      onPointerDown={(e) => {
        if (e.target instanceof Element && e.target.closest(".ow-key, .ow-big, [role=tab], .ow-rocker")) sounds.click()
      }}
      onDragEnter={(e) => {
        if (!hasFiles(e)) return
        dragDepth.current++
        setDropping(true)
      }}
      onDragLeave={(e) => {
        if (hasFiles(e) && --dragDepth.current <= 0) setDropping(false)
      }}
      onDragOver={(e) => hasFiles(e) && e.preventDefault()}
      onDrop={(e) => {
        if (!hasFiles(e)) return
        e.preventDefault()
        dragDepth.current = 0
        setDropping(false)
        const dropped = e.dataTransfer.files
        // Project files of ours (`.json`) as they always went; anything else is KiCad's, folders included.
        if (isProjectFileDrop(dropped)) return importFile(dropped[0])
        kicad.controller.startFromDrop(entriesFromDrop(e.dataTransfer))
      }}
    >
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) importFile(f)
          e.target.value = ""
        }}
      />
      <input
        ref={kicadRef}
        type="file"
        multiple
        accept={ACCEPTED_EXTENSIONS.join(",")}
        className="hidden"
        aria-label="Design files"
        onChange={(e) => {
          if (e.target.files?.length) kicad.controller.start(entriesFromFiles(e.target.files), designFormat.current)
          e.target.value = ""
        }}
      />

      <div ref={deskRef} className="relative mx-auto flex min-h-full max-w-[1760px] flex-col gap-6 px-4 py-5 sm:px-8 sm:py-8 xl:h-full xl:min-h-[800px] xl:gap-10 xl:px-10">
        <DeskLamp />
        <DeskCables root={deskRef} monitor={monitorRef} modules={plugs} />

        <a href="/" aria-label="Openwell Labs, projects" className="relative z-[1] flex items-center gap-2.5 px-1 text-[#ebe7d8] xl:hidden">
          <OpenwellMark className="size-[28px]" />
          <OpenwellWordmark className="h-[22px] w-[87px]" />
        </a>

        {/* ─── the wall: instructions, the monitor, the photo and the disk rack ─── */}
        <div className="relative z-[1] flex min-h-0 flex-1 gap-8">
          <aside className="hidden w-[220px] shrink-0 flex-col gap-7 xl:flex">
            <a href="/" aria-label="Openwell Labs, projects" className="flex items-center gap-2.5 text-[#ebe7d8] hover:opacity-90">
              <OpenwellMark className="size-[36px]" />
              <OpenwellWordmark className="h-[28px] w-[110px]" />
            </a>
            <div className="ow-paper -rotate-1 px-4 pb-4 pt-3.5">
              <div className="ow-px mb-3 flex items-center justify-between !text-[13px]">
                Instruction. <span className="text-[var(--red)]">✶</span>
              </div>
              <ol className="ow-vt space-y-1.5 text-[21px] leading-[1.02]">
                <li>1. Press the red button.</li>
                <li>2. Place your parts.</li>
                <li>3. Wire and route.</li>
                <li>4. Export Gerbers.</li>
              </ol>
              <div className="ow-vt mt-3 border-t-2 border-dashed border-[#9a958a] pt-2 text-[18px] leading-tight text-[#5d5a50]">Or tune channel I for a ready-made board.</div>
            </div>
            <div className="ow-sticky ml-5 w-[180px] rotate-2 px-3.5 pb-3.5 pt-3">
              <div className="ow-px mb-2 !text-[12px]">Don&apos;t panic!</div>
              <ul className="ow-vt space-y-1 text-[20px] leading-none">
                <li>N · new board</li>
                <li>1 / 2 · channel</li>
                <li>/ · tune in</li>
              </ul>
            </div>
          </aside>

          {monitor}

          <aside className="hidden w-[260px] shrink-0 flex-col justify-end gap-7 pt-[150px] xl:flex">
            {projects?.[0] ? (
              <button
                type="button"
                onClick={() => openProjectRoute(projects[0].id)}
                aria-label={`Open your last project, ${projects[0].name}`}
                className="ow-paper group relative ml-10 w-[190px] rotate-[2.5deg] p-2.5 pb-3 text-left transition-transform hover:rotate-0"
              >
                <span className="absolute -top-2 left-1/2 size-3.5 -translate-x-1/2 rounded-full border-2 border-[#521510] bg-[var(--red)]" />
                <span className="studio block aspect-[4/3] overflow-hidden p-2">
                  <ProjectPreview meta={projects[0]} storage={storage} />
                </span>
                <span className="ow-px mt-2.5 block !text-[10px] text-[#5d5a50]">Last session</span>
                <span className="ow-vt mt-1 block truncate text-[21px] leading-none">{projects[0].name}</span>
              </button>
            ) : (
              <span className="flex-1" />
            )}
            <DiskRack />
          </aside>
        </div>

        {/* ─── the desk ─── */}
        <div className="relative z-[1] grid shrink-0 grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-[160px_210px_minmax(300px,1fr)_230px_220px]">
          <Module title="Start" led={<span className={`ow-led green ${launch ? "is-on blinking" : "is-on"}`} />} className="items-center text-center" plug={plug(0)}>
            <button type="button" onClick={newProject} aria-label="New design: a blank board" aria-keyshortcuts="N" className="ow-big mt-0.5 size-[94px]">
              <span className="ow-big-cap flex flex-col items-center justify-center">
                <Plus size={24} strokeWidth={2.6} />
                <span className="ow-px mt-0.5 !text-[10px]">New</span>
              </span>
            </button>
            <span className="ow-px mt-4">New design</span>
          </Module>

          <Module title="Channel" plug={plug(1)}>
            <div className="grid grid-cols-2 gap-2">
              {CHANNELS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={shownChannel === c.id}
                  aria-label={`Channel ${c.roman}: ${c.name}`}
                  aria-keyshortcuts={c.id === "new" ? "1" : "2"}
                  onClick={() => tune(c.id)}
                  className="ow-key flex flex-col items-center gap-1.5 pb-2 pt-2"
                >
                  <span className="font-display text-[16px] font-[700] leading-none text-[var(--red)]">{c.roman}</span>
                  <span className="ow-px !text-[9.5px]">{c.name}</span>
                  <span className={`ow-led !h-[5px] !w-4 ${shownChannel === c.id ? "is-on green" : ""}`} />
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 px-1">
              <span className="ow-px text-[var(--label-2)]">View</span>
              <button
                type="button"
                role="switch"
                aria-checked={view === "list"}
                aria-label={view === "list" ? "List view: switch to grid" : "Grid view: switch to list"}
                onClick={() => setView(view === "list" ? "grid" : "list")}
                className="ow-rocker relative flex h-[30px] w-[86px] items-center"
              >
                <span className={`absolute left-[3px] top-[3px] h-[24px] w-[40px] rounded-[3px] bg-[var(--case-hi)] shadow-[inset_-2px_-2px_0_var(--case-dk)] ${view === "list" ? "translate-x-[40px]" : ""}`} />
                <span className="relative z-10 flex w-1/2 justify-center text-[var(--label)]">
                  <LayoutGrid size={13} />
                </span>
                <span className="relative z-10 flex w-1/2 justify-center text-[var(--label)]">
                  <List size={13} />
                </span>
              </button>
            </div>
          </Module>

          <Module title="Tuner · Find a project" led={<span className={`ow-led green ${tunedProject ? "is-on" : ""}`} />} className="sm:col-span-2 lg:col-span-1" plug={plug(2)}>
            <label className="ow-lcd flex h-[42px] items-center gap-2 px-3">
              <Search size={15} className="shrink-0 opacity-70" />
              <input
                ref={searchRef}
                type="search"
                aria-label="Search projects"
                placeholder="TYPE A NAME TO TUNE IN…"
                value={query}
                onChange={(e) => typeQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                    e.preventDefault()
                    seek(1)
                  } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                    e.preventDefault()
                    seek(-1)
                  } else if (e.key === "Enter" && tunedProject) {
                    e.preventDefault()
                    openProjectRoute(tunedProject.id)
                  } else if (e.key === "Escape") {
                    clearTuner()
                    e.currentTarget.blur()
                  }
                }}
                className="ow-vt min-w-0 flex-1 text-[22px] uppercase"
              />
              <span className="ow-vt shrink-0 text-[19px] opacity-80">{tunedIndex === null ? `${two(shown.length)} CH` : `${two(tunedIndex + 1)}/${two(shown.length)}`}</span>
            </label>
            {/* the dial: one station per project, the needle on the tuned one */}
            <div className="ow-lcd ow-dial relative mt-2 h-[32px] overflow-hidden px-3">
              <span className="ow-vt absolute left-3 top-0.5 max-w-[calc(100%-24px)] truncate text-[17px] uppercase leading-none opacity-90">
                {tunedProject ? `▸ ${tunedProject.name}` : projects?.length ? "◂ ▸ seek through your projects" : "no stations yet"}
              </span>
              {tunedIndex !== null && (
                <span
                  className="ow-needle absolute bottom-0 top-3 w-[2px] bg-[var(--led)] shadow-[0_0_6px_var(--led)]"
                  style={{ left: `calc(12px + (100% - 24px) * ${shown.length > 1 ? tunedIndex / (shown.length - 1) : 0.5})` }}
                />
              )}
            </div>
            <div className="mt-3 grid grid-cols-[1fr_1fr_1.4fr] gap-2">
              <button type="button" className="ow-key flex h-[34px] items-center justify-center" aria-label="Previous project" disabled={!shown.length} onClick={() => seek(-1)}>
                <ChevronLeft size={16} strokeWidth={2.6} />
              </button>
              <button type="button" className="ow-key flex h-[34px] items-center justify-center" aria-label="Next project" disabled={!shown.length} onClick={() => seek(1)}>
                <ChevronRight size={16} strokeWidth={2.6} />
              </button>
              <button
                type="button"
                className="ow-key green ow-px flex h-[34px] items-center justify-center gap-1.5"
                disabled={!tunedProject}
                onClick={() => tunedProject && openProjectRoute(tunedProject.id)}
              >
                Open
              </button>
            </div>
          </Module>

          <Module title="Import" plug={plug(3)}>
            <div className="grid grid-cols-2 gap-2">
              {importKeys.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={k.onClick}
                  aria-label={k.id === "project" ? "Import an Openwell Labs project file" : `Import from ${k.name}`}
                  className={`ow-key ${k.colour} ow-px flex h-[36px] items-center justify-center !text-[10.5px]`}
                >
                  {k.name}
                </button>
              ))}
            </div>
            <div className="ow-px mt-3 flex items-center gap-1.5 px-1 !text-[9.5px] leading-snug text-[var(--label-2)]">
              <FileUp size={12} className="shrink-0" /> Or drop files on the desk
            </div>
          </Module>

          <Module title="Clock · Disk" led={diskLed} plug={plug(4)}>
            <div className="ow-lcd flex flex-col items-center px-2 py-1.5">
              <span className="ow-vt text-[32px] leading-none tabular-nums">
                {two(now.getHours())}
                <span className={now.getSeconds() % 2 ? "opacity-30" : ""}>:</span>
                {two(now.getMinutes())}
              </span>
              <span className="ow-vt text-[17px] leading-none opacity-80">
                {two(now.getDate())}·{two(now.getMonth() + 1)}·{now.getFullYear()}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 px-1" title={storageNote}>
              <span className="ow-px !text-[10px]">{where}</span>
              <span className="ow-px !text-[10px] text-[var(--label-2)]">{projects === null ? "--" : two(count)} saved</span>
            </div>
            <span className="sr-only">{storageNote}</span>
          </Module>

          <DiskRack className="sm:col-span-2 lg:col-span-5 xl:hidden" />
        </div>
      </div>

      {dropping && (
        <div className="pointer-events-none fixed inset-0 z-40 flex animate-fade-in items-center justify-center bg-black/55 p-6">
          <div className="ow-mod ow-plastic flex flex-col items-center px-12 py-10 text-center">
            <FileUp size={26} className="text-[var(--red)]" />
            <p className="ow-px mt-3 !text-[15px]">Drop to import</p>
            <p className="mt-2 text-[13px] text-[var(--label-2)]">An Openwell Labs project file (.json), or a KiCad, Altium or EAGLE design, its files or its folder</p>
          </div>
        </div>
      )}
      <KicadImportDialog
        state={kicad.state}
        controller={kicad.controller}
        onOpen={(id) => {
          kicad.controller.close()
          openProjectRoute(id)
        }}
      />
      {deleting && <ConfirmDelete meta={deleting} location={storage.location} onCancel={cancelDelete} onConfirm={confirmDelete} />}
      {launch && <ConnectingBuffer name={launch.name} ready={launch.id !== null} onDone={() => launch.id && openProjectRoute(launch.id)} />}
    </div>
  )
}
