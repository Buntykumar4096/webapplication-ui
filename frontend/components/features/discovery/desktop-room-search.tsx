"use client"
import { useState } from "react"
import { Search, MapPin, SlidersHorizontal } from "lucide-react"
import { useT } from "@/components/shared/app-preferences"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { SelectField } from "@/components/ui/select-field"
import { SelectedSearchFilters } from "./selected-search-filters"
import {
  radiusOptions,
  roomTypes,
  availabilityFilters,
} from "@/config/room-options"
import type { useRoomDiscovery } from "@/hooks/use-room-discovery"

export function DesktopRoomSearch({
  discovery,
}: {
  discovery: ReturnType<typeof useRoomDiscovery>
}) {
  const t = useT(),
    [more, setMore] = useState(false),
    [custom, setCustom] = useState(false)
  const { form, setForm } = discovery
  const budgets = ["5000", "8000", "12000", "20000"]
  const customBudget =
    custom || (!!form.budget && !budgets.includes(form.budget))
  const count = [
    form.budget,
    form.type,
    form.tenant,
    form.availability !== "ALL",
    form.moveInDate,
    discovery.radius !== "all",
  ].filter(Boolean).length
  return (
    <div className="relative mx-auto -mt-10 hidden max-w-[1536px] px-6 sm:block lg:-mt-12">
      <Card className="rounded-3xl border-border/60 p-5 shadow-xl shadow-black/5 lg:p-6">
        <form onSubmit={discovery.search} aria-label={t("Find your next room")}>
          <h2 className="mb-5 flex items-center gap-3 text-xl font-bold lg:text-2xl">
            <Search className="size-6 text-primary" />
            {t("Find your next room")}
          </h2>
          <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] xl:gap-6">
            <Field id="desktop-location" label={t("City or locality")}>
              <div className="relative">
                <MapPin className="absolute top-4 left-3 size-5 text-primary" />
                <Input
                  id="desktop-location"
                  className="h-12 rounded-xl pl-10"
                  value={form.location}
                  onChange={(e) => discovery.changeLocation(e.target.value)}
                />
              </div>
            </Field>
            <Field id="desktop-budget" label={t("Monthly budget")}>
              <SelectField
                id="desktop-budget"
                className="rounded-xl"
                value={customBudget ? "custom" : form.budget || "all"}
                onValueChange={(value) => {
                  setCustom(value === "custom")
                  setForm({
                    ...form,
                    budget: value === "all" || value === "custom" ? "" : value,
                  })
                }}
                options={[
                  { value: "all", label: t("Any budget") },
                  ...budgets.map((value) => ({
                    value,
                    label: "\u20b9" + Number(value).toLocaleString("en-IN"),
                  })),
                  { value: "custom", label: t("Custom budget") },
                ]}
              />
              {customBudget && (
                <Input
                  aria-label={t("Custom budget")}
                  type="number"
                  min="1"
                  step="1"
                  className="h-11 rounded-xl"
                  value={form.budget}
                  onChange={(e) => setForm({ ...form, budget: e.target.value })}
                />
              )}
            </Field>
            <Field id="desktop-type" label={t("Room type")}>
              <SelectField
                id="desktop-type"
                className="rounded-xl"
                value={form.type || "all"}
                onValueChange={(value) =>
                  setForm({ ...form, type: value === "all" ? "" : value })
                }
                options={[
                  { value: "all", label: t("Any room type") },
                  ...roomTypes.map((value) => ({ value, label: value })),
                ]}
              />
            </Field>
            <Field id="desktop-availability" label={t("Availability")}>
              <SelectField
                id="desktop-availability"
                className="rounded-xl"
                value={form.availability || "ALL"}
                onValueChange={(value) =>
                  setForm({ ...form, availability: value, moveInDate: "" })
                }
                options={availabilityFilters}
              />
              {form.availability === "UPCOMING" && (
                <Input
                  aria-label={t("Preferred move-in date")}
                  type="date"
                  className="h-11 rounded-xl"
                  value={form.moveInDate || ""}
                  onChange={(e) =>
                    setForm({ ...form, moveInDate: e.target.value })
                  }
                />
              )}
            </Field>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <Button
                variant="secondary"
                className="h-12 rounded-xl px-4"
                disabled={discovery.locating}
                onClick={() => discovery.nearbySearch()}
              >
                <MapPin className="size-5" />
                {t(discovery.locating ? "Getting location…" : "Search near me")}
              </Button>
              <Field
                id="desktop-radius"
                label={t("Within")}
                className="flex items-center gap-3"
              >
                <SelectField
                  id="desktop-radius"
                  className="h-12 w-28 rounded-xl"
                  value={discovery.radius}
                  onValueChange={discovery.changeRadius}
                  options={radiusOptions}
                />
              </Field>
            </div>
            <div className="flex flex-1 items-center justify-end gap-3 lg:flex-none">
              <Button
                variant="outline"
                className="h-12 rounded-xl px-4"
                aria-expanded={more}
                aria-controls="desktop-more-filters"
                onClick={() => setMore((v) => !v)}
              >
                <SlidersHorizontal className="size-5" />
                {t("More filters")}
                <span className="grid size-6 place-items-center rounded-full bg-primary/10 text-xs">
                  {count}
                </span>
              </Button>
              <Button
                type="submit"
                className="h-12 flex-1 rounded-xl px-5 text-base lg:min-w-56 xl:min-w-64"
              >
                <Search className="size-5" />
                {t("Search rooms")}
              </Button>
            </div>
          </div>
          <SelectedSearchFilters
            form={form}
            radius={discovery.radius}
            onRemove={(key) => {
              if (key === "budget") setCustom(false)
              discovery.removeFilter(key)
            }}
          />
          {more && (
            <section
              id="desktop-more-filters"
              aria-label={t("More filters")}
              className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 p-4"
            >
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-bold">
                  {t("Tenants")}
                </legend>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {[
                    { value: "", label: "Anyone" },
                    { value: "BOYS", label: "Boys" },
                    { value: "GIRLS", label: "Girls" },
                    { value: "FAMILY", label: "Family" },
                  ].map(({ value, label }) => (
                    <Label
                      key={value}
                      className="flex cursor-pointer items-center gap-2 font-normal"
                    >
                      <Input
                        type="radio"
                        name="desktop-tenant"
                        value={value}
                        checked={(form.tenant || "") === value}
                        onChange={() => setForm({ ...form, tenant: value })}
                        className="size-4 rounded-full p-0 accent-primary"
                      />
                      {t(label)}
                    </Label>
                  ))}
                </div>
              </fieldset>
              <Button
                variant="link"
                size="sm"
                onClick={() => {
                  setCustom(false)
                  discovery.resetFilters()
                }}
              >
                {t("Reset all")}
              </Button>
            </section>
          )}
        </form>
      </Card>
    </div>
  )
}
