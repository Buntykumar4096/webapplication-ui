"use client"
import { CalendarClock } from "lucide-react"
import { useT } from "@/components/shared/app-preferences"
import {
  availabilityLabel,
  expectedDateLabel,
  roomAvailability,
  indiaToday,
} from "@/lib/rooms/availability"
import type { Room } from "@/types"
export function RoomAvailabilityInfo({ room }: { room: Room }) {
  const t = useT(),
    a = roomAvailability(room)
  if (a.status !== "UPCOMING_VACANCY") return null
  const pending =
    a.confirmationPending ||
    (!!a.expectedDate && a.expectedDate <= indiaToday())
  return (
    <div className="mt-3 space-y-1 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-100">
      <p className="flex items-start gap-2 font-semibold">
        <CalendarClock className="mt-0.5 size-4 shrink-0" />
        {t(availabilityLabel(room))}
      </p>
      {a.expectedDate && (
        <p>
          {t("Expected")}: {expectedDateLabel(a.expectedDate)}
        </p>
      )}
      {!pending && a.daysRemaining != null && (
        <p>
          {a.daysRemaining} {t("days remaining (expected)")}
        </p>
      )}
      {a.remarks && (
        <p className="break-words whitespace-pre-wrap">{a.remarks}</p>
      )}
    </div>
  )
}
