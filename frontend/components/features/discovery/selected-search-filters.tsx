"use client"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"
import { expectedDateLabel } from "@/lib/rooms/availability"
import { radiusOptions } from "@/config/room-options"
import type { RoomSearch, RoomFilterKey } from "@/types"

function compactBudget(value: number) {
  if (value < 1000) return String(value)
  const divisor = value >= 100000 ? 100000 : 1000
  return (
    (value / divisor).toLocaleString("en-IN", { maximumFractionDigits: 1 }) +
    (divisor === 100000 ? "L" : "k")
  )
}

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
    chips: { key: RoomFilterKey; label: string; short?: string }[] = []
  if (form.budget)
    chips.push({
      key: "budget",
      short: "\u20b9" + compactBudget(Number(form.budget)),
      label:
        t("Budget") + ": \u20b9" + Number(form.budget).toLocaleString("en-IN"),
    })
  if (form.type)
    chips.push({
      key: "type",
      label: t("Room type") + ": " + t(form.type),
      short: t(
        (
          {
            "Single Room": "Single Room",
            "Double Sharing Room": "Sharing",
            "Paying Guest (PG)": "PG",
            "Shared Flat": "Shared Flat",
          } as Record<string, string>
        )[form.type] || form.type
      ),
    })
  if (form.availability && form.availability !== "ALL")
    chips.push({
      key: "availability",
      label: t(form.availability === "NOW" ? "Available" : "Upcoming"),
    })
  if (form.availability === "UPCOMING" && form.moveInDate)
    chips.push({
      key: "moveInDate",
      short: expectedDateLabel(form.moveInDate).replace(/ \d{4}$/, ""),
      label: t("Move-in") + ": " + expectedDateLabel(form.moveInDate),
    })
  const tenantLabels: Record<string, string> = {
    BOYS: "Boys",
    GIRLS: "Girls",
    FAMILY: "Family",
  }
  const tenant = tenantLabels[form.tenant || ""]
  if (tenant)
    chips.push({
      key: "tenant",
      label: t("Tenants") + ": " + t(tenant),
      short: t(tenant),
    })
  if (radius !== "all")
    chips.push({
      key: "radius",
      short:
        radiusOptions.find((option) => option.value === radius)?.label ||
        radius + " km",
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
      className="mt-2 min-w-0"
    >
      <ul className="flex max-w-full gap-1 overflow-x-auto pb-1 sm:flex-wrap">
        {chips.map(({ key, label, short }) => (
          <li key={key} className="shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1 rounded-full border-primary/20 bg-primary/5 px-1.5 py-0 text-[11px] font-normal text-primary sm:h-8 sm:px-2 sm:text-xs"
              aria-label={t("Remove filter") + ": " + label}
              title={t("Remove filter") + ": " + label}
              onClick={() => onRemove(key)}
            >
              <span className="whitespace-nowrap">{short || label}</span>
              <X className="size-2.5 shrink-0 sm:size-3" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
