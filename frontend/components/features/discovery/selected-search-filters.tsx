"use client"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"
import { expectedDateLabel } from "@/lib/rooms/availability"
import { radiusOptions } from "@/config/room-options"
import type { RoomSearch, RoomFilterKey } from "@/types"

export function SelectedSearchFilters({
  form,
  radius,
  onRemove,
}: {
  form: RoomSearch
  radius: string
  onRemove: (key: RoomFilterKey) => void
}) {
  const t = useT(),
    chips: { key: RoomFilterKey; label: string }[] = []
  if (form.budget)
    chips.push({
      key: "budget",
      label:
        t("Budget") + ": \u20b9" + Number(form.budget).toLocaleString("en-IN"),
    })
  if (form.type)
    chips.push({ key: "type", label: t("Room type") + ": " + t(form.type) })
  if (form.availability && form.availability !== "ALL")
    chips.push({
      key: "availability",
      label: t(form.availability === "NOW" ? "Available" : "Upcoming"),
    })
  if (form.availability === "UPCOMING" && form.moveInDate)
    chips.push({
      key: "moveInDate",
      label: t("Move-in") + ": " + expectedDateLabel(form.moveInDate),
    })
  const tenantLabels: Record<string, string> = {
    BOYS: "Boys",
    GIRLS: "Girls",
    FAMILY: "Family",
  }
  const tenant = tenantLabels[form.tenant || ""]
  if (tenant)
    chips.push({ key: "tenant", label: t("Tenants") + ": " + t(tenant) })
  if (radius !== "all")
    chips.push({
      key: "radius",
      label:
        t("Within") +
        ": " +
        (radiusOptions.find((option) => option.value === radius)?.label ||
          radius + " km"),
    })
  if (!chips.length) return null
  return (
    <section
      aria-label={t("Selected filters")}
      aria-live="polite"
      className="mt-3"
    >
      <ul className="flex flex-wrap gap-2">
        {chips.map(({ key, label }) => (
          <li key={key} className="max-w-full">
            <Button
              variant="outline"
              size="sm"
              className="h-auto min-h-8 max-w-full gap-2 rounded-full border-primary/20 bg-primary/5 px-3 py-1 text-xs font-normal text-primary"
              aria-label={t("Remove filter") + ": " + label}
              title={t("Remove filter") + ": " + label}
              onClick={() => onRemove(key)}
            >
              <span className="min-w-0 text-left break-words whitespace-normal">
                {label}
              </span>
              <X className="size-3.5 shrink-0" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
