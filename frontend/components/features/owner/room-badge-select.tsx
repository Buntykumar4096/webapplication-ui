"use client"

import { useEffect, useId, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { useT } from "@/components/shared/app-preferences"
import { roomBadges } from "@/config/room-badges"

export function RoomBadgeSelect({
  value,
  onChange,
}: {
  value: string[]
  onChange: (value: string[]) => void
}) {
  const t = useT()
  const id = useId()
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLFieldSetElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", escape)
    }
  }, [open])
  return (
    <fieldset
      ref={container}
      className="relative col-span-full min-w-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOpen(false)
      }}
    >
      <legend className="mb-2 text-base font-semibold">
        {t("Room highlights (optional)")}
      </legend>
      <Button
        ref={trigger}
        type="button"
        variant="outline"
        aria-expanded={open}
        aria-controls={id}
        className="h-12 w-full justify-between text-base font-normal"
        onClick={() => setOpen(!open)}
      >
        <span>
          {t("Room highlights")} ({value.length})
        </span>
        <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
      </Button>
      {open && (
        <div
          id={id}
          className="absolute top-full z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-border bg-card p-2 text-card-foreground shadow-lg"
        >
          {roomBadges.map((badge, index) => (
            <Label
              key={badge}
              htmlFor={`${id}-${index}`}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded px-3 py-2 hover:bg-muted"
            >
              <Checkbox
                id={`${id}-${index}`}
                checked={value.includes(badge)}
                onCheckedChange={(checked) =>
                  onChange(
                    checked === true
                      ? [...value, badge]
                      : value.filter((item) => item !== badge)
                  )
                }
              />
              <span>{t(badge)}</span>
            </Label>
          ))}
        </div>
      )}
    </fieldset>
  )
}
