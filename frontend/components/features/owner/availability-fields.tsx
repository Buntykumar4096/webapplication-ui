"use client"
import { useT } from "@/components/shared/app-preferences"
import { Field } from "@/components/ui/field"
import { SelectField } from "@/components/ui/select-field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import type { RoomAvailability, AvailabilityStatus } from "@/types"
export function AvailabilityFields({
  value,
  onChange,
  error,
}: {
  value: RoomAvailability
  onChange: (value: RoomAvailability) => void
  error?: string
}) {
  const t = useT()
  const update = (patch: Partial<RoomAvailability>) =>
    onChange({ ...value, ...patch })
  return (
    <section
      className="space-y-4 rounded-xl border border-border bg-muted/30 p-4 sm:col-span-2"
      aria-label={t("Room availability")}
    >
      <Field
        id="availability"
        label={t("Room availability")}
        error={error}
        required
      >
        <SelectField
          id="availability"
          value={value.status}
          invalid={!!error}
          onValueChange={(status) =>
            update({ status: status as AvailabilityStatus })
          }
          options={[
            { value: "AVAILABLE_NOW", label: "Available Now" },
            { value: "UPCOMING_VACANCY", label: "Upcoming Vacancy" },
            { value: "OCCUPIED", label: "Occupied" },
          ]}
        />
      </Field>
      {value.status === "UPCOMING_VACANCY" && (
        <>
          <Field
            id="expected-date"
            label={t("Expected availability date")}
            required
          >
            <Input
              id="expected-date"
              type="date"
              required
              value={value.expectedDate || ""}
              onChange={(e) => update({ expectedDate: e.target.value || null })}
            />
          </Field>
          <Label className="flex items-start gap-3">
            <Checkbox
              checked={value.advanceEnquiries}
              onCheckedChange={(checked) =>
                update({ advanceEnquiries: checked === true })
              }
            />
            {t("Accept advance enquiries")}
          </Label>
          <Label className="flex items-start gap-3">
            <Checkbox
              checked={value.advanceVisits}
              onCheckedChange={(checked) =>
                update({
                  advanceVisits: checked === true,
                  occupantConsent: false,
                })
              }
            />
            {t("Allow advance room visits")}
          </Label>
          {value.advanceVisits && (
            <Label className="flex items-start gap-3 text-sm">
              <Checkbox
                checked={value.occupantConsent}
                onCheckedChange={(checked) =>
                  update({ occupantConsent: checked === true })
                }
              />
              {t(
                "The current occupant has consented to advance visits. I will coordinate each visit privately."
              )}
            </Label>
          )}
          <Field
            id="availability-remarks"
            label={t("Additional availability remarks (optional)")}
          >
            <Textarea
              id="availability-remarks"
              maxLength={500}
              value={value.remarks}
              onChange={(e) => update({ remarks: e.target.value })}
            />
          </Field>
          <p className="text-xs text-muted-foreground">
            {t(
              "This date is expected, not confirmed. Enquiries and visits do not reserve the room."
            )}
          </p>
        </>
      )}
    </section>
  )
}
