"use client"
import { useEffect, useId, useRef, useState } from "react"
import { Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PreferenceControls, useT } from "@/components/shared/app-preferences"
export function MobileSettings() {
  const t = useT(),
    [open, setOpen] = useState(false),
    root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    id = useId()
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", outside)
    return () => document.removeEventListener("pointerdown", outside)
  }, [open])
  return (
    <div
      ref={root}
      className="relative sm:hidden"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false)
          trigger.current?.focus()
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setOpen(false)
      }}
    >
      <Button
        ref={trigger}
        size="icon"
        variant="outline"
        className="rounded-xl"
        aria-label={t("Settings")}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <Settings className="size-5" />
      </Button>
      {open && (
        <section
          id={id}
          role="dialog"
          aria-label={t("Settings")}
          className="absolute top-full right-0 z-50 mt-3 w-60 rounded-2xl border border-border bg-card p-4 shadow-xl"
        >
          <h2 className="mb-3 font-bold">{t("Settings")}</h2>
          <p className="mb-2 text-sm text-muted-foreground">
            {t("Language & theme")}
          </p>
          <PreferenceControls />
        </section>
      )}
    </div>
  )
}
