import { Keyboard, Lightbulb, MessageSquareText, Monitor, Settings } from "lucide-react"
import { useRef, useState } from "react"
import { THEMES, useTheme } from "../store/themeStore"
import { IconButton, Kbd, useDismiss } from "../ui/controls"
import { Floppy } from "../ui/Floppy"
import { Tooltip } from "../ui/Tooltip"
import { useFeedbackForm } from "./FeedbackForm"

const ROW = "flex h-8 w-full items-center gap-2.5 rounded-[7px] px-2.5 text-left text-[13px] text-ink hover:bg-chrome"

/**
 * The gear at the top bar's right: the finish (System, or one of the website's five), Keyboard shortcuts and Show
 * tips (in the editor, which passes `onShortcuts` and `onTips`) and Send feedback (where the host
 * takes it), whose form opens under the gear.
 */
export function SettingsMenu({ onShortcuts, onTips }: { onShortcuts?: () => void; onTips?: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))
  const pref = useTheme((s) => s.pref)
  const setPref = useTheme((s) => s.setPref)
  const feedback = useFeedbackForm(ref)
  return (
    <div ref={ref} className="relative">
      <IconButton label="Settings" aria-haspopup="menu" aria-expanded={open} className={open ? "bg-chrome-2 text-ink" : ""} onClick={() => setOpen(!open)}>
        <Settings size={17} />
      </IconButton>
      {open && (
        <div role="menu" aria-label="Settings" className="absolute right-0 top-10 z-30 w-[236px] origin-top-right animate-pop-in rounded-[10px] border border-line bg-surface p-1 shadow-menu">
          {/* The website's five finishes as floppies, and System; a click shows the change while the menu stays open. */}
          <div role="group" aria-label="Theme" className="px-2.5 pb-2 pt-1.5">
            <div aria-hidden className="mb-2 flex items-center justify-between">
              <span className="ow-label text-ink-3">Finish</span>
              <span className="font-tech text-[12px] text-ink">{pref === "system" ? "System" : THEMES.find((t) => t.id === pref)?.name}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Tooltip label="System">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-label="System"
                  aria-checked={pref === "system"}
                  onClick={(e) => setPref("system", { x: e.clientX, y: e.clientY })}
                  className={`flex h-[31px] w-[28px] items-center justify-center rounded-[5px] border transition-[transform,border-color] hover:-translate-y-0.5 ${pref === "system" ? "border-brand text-ink" : "border-line text-ink-2"}`}
                >
                  <Monitor size={14} />
                </button>
              </Tooltip>
              {THEMES.map((t) => (
                <Tooltip key={t.id} label={t.name}>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-label={t.name}
                    aria-checked={pref === t.id}
                    onClick={(e) => setPref(t.id, { x: e.clientX, y: e.clientY })}
                    className={`rounded-[5px] p-px transition-transform hover:-translate-y-0.5 ${pref === t.id ? "ring-2 ring-brand ring-offset-1 ring-offset-surface" : ""}`}
                  >
                    <Floppy t={t} size={28} />
                  </button>
                </Tooltip>
              ))}
            </div>
          </div>
          {(onShortcuts || onTips || feedback.available) && <div role="separator" className="mx-1 my-1 h-px bg-line" />}
          {onShortcuts && (
            <button
              type="button"
              role="menuitem"
              aria-keyshortcuts="?"
              onClick={() => {
                setOpen(false)
                onShortcuts()
              }}
              className={ROW}
            >
              <span className="text-ink-2">
                <Keyboard size={15} />
              </span>
              <span className="flex-1">Keyboard shortcuts</span>
              <span aria-hidden className="flex">
                <Kbd>?</Kbd>
              </span>
            </button>
          )}
          {onTips && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onTips()
              }}
              className={ROW}
            >
              <span className="text-ink-2">
                <Lightbulb size={15} />
              </span>
              <span className="flex-1">Show tips</span>
            </button>
          )}
          {feedback.available && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                feedback.show()
              }}
              className={ROW}
            >
              <span className="text-ink-2">
                <MessageSquareText size={15} />
              </span>
              <span className="flex-1">Send feedback</span>
            </button>
          )}
        </div>
      )}
      {feedback.form}
    </div>
  )
}
