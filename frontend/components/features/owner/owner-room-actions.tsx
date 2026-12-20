"use client"
import { useEffect, useId, useRef, useState } from "react"
import Link from "next/link"
import {
  MoreHorizontal,
  Pencil,
  CalendarCheck,
  Trash2,
  CheckCircle2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"
import type { Room } from "@/types"
export function OwnerRoomActions({
  room,
  busy,
  onAvailability,
  onDelete,
  onManage,
}: {
  room: Room
  busy: boolean
  onAvailability: (available: boolean) => void
  onDelete: () => void
  onManage?: () => void
}) {
  const t = useT(),
    id = useId(),
    [open, setOpen] = useState(false),
    root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", outside)
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    return () => document.removeEventListener("pointerdown", outside)
  }, [open])
  const close = () => {
    setOpen(false)
    trigger.current?.focus()
  }
  return (
    <div
      ref={root}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setOpen(false)
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault()
          close()
        }
        if (open && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          e.preventDefault()
          const items = Array.from(
              root.current?.querySelectorAll<HTMLElement>(
                '[role="menuitem"]:not(:disabled)'
              ) || []
            ),
            index = items.indexOf(document.activeElement as HTMLElement)
          items[
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? items.length - 1
                : (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
                  items.length
          ]?.focus()
        }
      }}
    >
      <Button
        ref={trigger}
        variant="outline"
        size="icon"
        disabled={busy}
        aria-label={t("Room actions") + ": " + room.title}
        title={t("Room actions")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        <MoreHorizontal className="size-5" aria-hidden="true" />
      </Button>
      {open && (
        <div
          id={id}
          role="menu"
          aria-label={t("Room actions")}
          className="absolute right-0 bottom-full z-40 mb-2 w-56 max-w-[calc(100vw-3rem)] rounded-xl border border-border bg-card p-1.5 text-card-foreground shadow-xl"
        >
          <Button
            asChild
            variant="ghost"
            className="w-full justify-start"
            role="menuitem"
          >
            <Link href={"/edit-room/" + room.id} onClick={() => setOpen(false)}>
              <Pencil className="size-4" />
              {t("Edit room")}
            </Link>
          </Button>
          {onManage && (
            <Button
              role="menuitem"
              variant="ghost"
              className="w-full justify-start"
              onClick={() => {
                close()
                onManage()
              }}
            >
              <CalendarCheck className="size-4" />
              {t("Manage availability")}
            </Button>
          )}
          {room.status === "BOOKED" ? (
            <Button
              role="menuitem"
              variant="ghost"
              className="w-full justify-start"
              onClick={() => {
                close()
                onAvailability(true)
              }}
            >
              <CheckCircle2 className="size-4" />
              {t("Available again")}
            </Button>
          ) : (
            <>
              <Button
                role="menuitem"
                variant="ghost"
                className="w-full justify-start"
                onClick={() => {
                  close()
                  onAvailability(false)
                }}
              >
                <CalendarCheck className="size-4" />
                {t("Mark booked")}
              </Button>
            </>
          )}
          <div className="my-1 border-t border-border" />
          <Button
            role="menuitem"
            variant="ghost"
            className="w-full justify-start text-destructive"
            onClick={() => {
              close()
              onDelete()
            }}
          >
            <Trash2 className="size-4" />
            {t("Delete room")}
          </Button>
        </div>
      )}
    </div>
  )
}
