"use client"
import { useState } from "react"
import { CalendarDays, House, UsersRound, Wallet, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { SelectField } from "@/components/ui/select-field"
import { useT } from "@/components/shared/app-preferences"
import { radiusOptions, roomTypes } from "@/config/room-options"
import type { RoomSearch } from "@/types"

const tabs = [
  { key: "budget", label: "Budget", Icon: Wallet },
  { key: "type", label: "Room type", Icon: House },
  { key: "availability", label: "Availability", Icon: CalendarDays },
  { key: "tenant", label: "Tenants", Icon: UsersRound },
] as const

export function MobileSearchFilters({
  form,
  setForm,
  radius,
  changeRadius,
  onReset,
  onClose,
}: {
  form: RoomSearch
  setForm: (form: RoomSearch) => void
  radius: string
  changeRadius: (value: string) => void
  onReset: () => void
  onClose: () => void
}) {
  const t = useT(),
    [tab, setTab] = useState<(typeof tabs)[number]["key"]>("budget")
  function change(key: keyof RoomSearch, value: string) {
    setForm({ ...form, [key]: value })
  }
  function choices(
    key: "availability" | "tenant",
    options: { value: string; label: string }[]
  ) {
    return (
      <div className="space-y-1">
        {options.map(({ value, label }) => (
          <Label
            key={value}
            className="flex min-h-11 cursor-pointer items-center gap-3 py-1 text-sm font-normal"
          >
            <Input
              type="radio"
              name={"filter-" + key}
              value={value}
              checked={
                (form[key] || (key === "availability" ? "ALL" : "")) === value
              }
              onChange={() =>
                setForm({
                  ...form,
                  [key]: value,
                  ...(key === "availability" ? { moveInDate: "" } : {}),
                })
              }
              className="size-5 shrink-0 rounded-full p-0 accent-primary"
            />
            {t(label)}
          </Label>
        ))}
      </div>
    )
  }
  return (
    <section
      id="search-filters"
      aria-label={t("Filter rooms")}
      className="mt-3 overflow-hidden rounded-2xl border border-border bg-card sm:hidden"
    >
      <div className="flex items-center gap-2 px-3 py-3">
        <h3 className="mr-auto font-bold">{t("Filter rooms")}</h3>
        <Button
          variant="link"
          size="sm"
          className="px-1 font-normal underline"
          onClick={onReset}
        >
          {t("Reset all")}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("Close filters")}
          onClick={onClose}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="grid min-h-56 grid-cols-[35%_1fr]">
        <div
          role="tablist"
          aria-label={t("Room filters")}
          aria-orientation="vertical"
          className="bg-muted/80"
        >
          {tabs.map(({ key, label, Icon }, index) => (
            <Button
              key={key}
              id={"filter-tab-" + key}
              role="tab"
              aria-label={t(label)}
              aria-selected={tab === key}
              aria-controls={"filter-content-" + key}
              tabIndex={tab === key ? 0 : -1}
              variant="ghost"
              className={
                "h-14 w-full justify-start gap-1.5 rounded-none px-2 text-xs min-[375px]:text-sm " +
                (tab === key
                  ? "bg-card font-bold text-primary"
                  : "font-normal text-muted-foreground")
              }
              onClick={() => setTab(key)}
              onKeyDown={(e) => {
                let next = index
                if (e.key === "ArrowDown") next = (index + 1) % tabs.length
                else if (e.key === "ArrowUp")
                  next = (index + tabs.length - 1) % tabs.length
                else if (e.key === "Home") next = 0
                else if (e.key === "End") next = tabs.length - 1
                else return
                e.preventDefault()
                setTab(tabs[next].key)
                document.getElementById("filter-tab-" + tabs[next].key)?.focus()
              }}
            >
              <Icon className="size-4 shrink-0" />
              {t(label)}
              {(key === "availability"
                ? form.availability !== "ALL"
                : !!form[key]) && (
                <span
                  aria-label={t("Selected")}
                  className="ml-auto size-1.5 shrink-0 rounded-full bg-primary"
                />
              )}
            </Button>
          ))}
        </div>
        <div
          role="tabpanel"
          id={"filter-content-" + tab}
          aria-labelledby={"filter-tab-" + tab}
          className="min-w-0 p-3"
        >
          <h4 className="mb-2 text-sm font-bold">
            {t(tabs.find((v) => v.key === tab)!.label)}
          </h4>
          {tab === "budget" && (
            <Field id="mobile-search-budget" label={t("Monthly budget")}>
              <Input
                id="mobile-search-budget"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={form.budget}
                onChange={(e) => change("budget", e.target.value)}
                className="h-11"
              />
              <div className="mt-2 flex flex-wrap gap-1">
                {[5000, 8000, 12000].map((value) => (
                  <Button
                    key={value}
                    size="sm"
                    variant="outline"
                    className="px-2"
                    onClick={() => change("budget", String(value))}
                  >
                    {"\u20b9" + value.toLocaleString("en-IN")}
                  </Button>
                ))}
              </div>
            </Field>
          )}
          {tab === "type" && (
            <Field id="mobile-search-type" label={t("Room type")}>
              <SelectField
                id="mobile-search-type"
                value={form.type || "all"}
                onValueChange={(v) => change("type", v === "all" ? "" : v)}
                options={[
                  { value: "all", label: t("Any room type") },
                  ...roomTypes.map((value) => ({ value, label: value })),
                ]}
              />
            </Field>
          )}
          {tab === "availability" && (
            <>
              {choices("availability", [
                { value: "NOW", label: "Available" },
                { value: "UPCOMING", label: "Upcoming" },
              ])}
              {form.availability === "UPCOMING" && (
                <Field
                  id="mobile-move-in-date"
                  label={t("Preferred move-in date")}
                  className="mt-3"
                >
                  <Input
                    id="mobile-move-in-date"
                    type="date"
                    min={new Intl.DateTimeFormat("en-CA", {
                      timeZone: "Asia/Kolkata",
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                    }).format(new Date())}
                    value={form.moveInDate || ""}
                    onChange={(e) => change("moveInDate", e.target.value)}
                    className="h-11 min-w-0 px-2 text-sm"
                  />
                </Field>
              )}
              <Field
                id="mobile-search-radius"
                label={t("Within")}
                className="mt-4"
              >
                <SelectField
                  id="mobile-search-radius"
                  value={radius}
                  onValueChange={changeRadius}
                  options={radiusOptions}
                  className="h-10 w-24"
                />
              </Field>
            </>
          )}
          {tab === "tenant" &&
            choices("tenant", [
              { value: "BOYS", label: "Boys" },
              { value: "GIRLS", label: "Girls" },
              { value: "FAMILY", label: "Family" },
              { value: "", label: "Anyone" },
            ])}
        </div>
      </div>
    </section>
  )
}
