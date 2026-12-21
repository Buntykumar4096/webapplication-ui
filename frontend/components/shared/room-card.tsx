"use client"
import {
  availabilityLabel,
  expectedDateLabel,
  roomAvailability,
} from "@/lib/rooms/availability"
import { VacancySubscribeButton } from "@/components/features/rooms/vacancy-actions"
import { RoomBadges } from "@/components/shared/room-badges"
import Link from "next/link"
import type { ReactNode } from "react"
import { useT } from "@/components/shared/app-preferences"
import { Heart, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { RoomImage } from "@/components/shared/room-image"
import { formatRent } from "@/lib/format"
import type { Room } from "@/types"
export function RoomCard({
  room,
  saved,
  onSave,
  owner = false,
  actions,
  loggedIn = false,
}: {
  room: Room
  saved?: boolean
  onSave?: () => void
  owner?: boolean
  actions?: ReactNode
  loggedIn?: boolean
}) {
  const t = useT(),
    href = "/rooms/" + room.id,
    availability = roomAvailability(room),
    upcoming = availability.status === "UPCOMING_VACANCY"
  return (
    <Card
      role="article"
      aria-label={room.title}
      className={"relative " + (owner ? "overflow-visible" : "overflow-hidden")}
    >
      <Link
        href={href}
        aria-label={"View " + room.title}
        className="block overflow-hidden rounded-t-xl focus-visible:outline-2 focus-visible:outline-ring"
      >
        <RoomImage
          src={room.imageUrl}
          alt={room.title}
          className="h-56 w-full"
        />
      </Link>
      {(owner || roomAvailability(room).status === "UPCOMING_VACANCY") && (
        <span
          data-testid="owner-availability"
          className={
            "pointer-events-none absolute top-3 left-3 max-w-[calc(100%-5rem)] rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm " +
            (roomAvailability(room).status !== "AVAILABLE_NOW"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-900")
          }
        >
          <span className="block">{t(availabilityLabel(room))}</span>
          {upcoming && availability.expectedDate && (
            <span className="mt-0.5 block text-[11px] font-medium">
              {t("Expected")}:{" "}
              <time dateTime={availability.expectedDate}>
                {expectedDateLabel(availability.expectedDate)}
              </time>
            </span>
          )}
        </span>
      )}
      {onSave && (
        <Button
          variant="outline"
          size="icon"
          className="absolute top-3 right-3 rounded-full"
          aria-label={saved ? "Unsave " + room.title : "Save " + room.title}
          aria-pressed={saved}
          onClick={onSave}
        >
          <Heart className="size-5" fill={saved ? "currentColor" : "none"} />
        </Button>
      )}
      <div className="min-w-0 p-4 break-words sm:p-5">
        <p className="text-xs font-bold tracking-wide text-primary">
          {t(room.type)}
        </p>
        <h2 className="mt-2 text-xl font-bold break-words">
          <Link
            href={href}
            className="hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            {room.title}
          </Link>
        </h2>
        <Link
          href={href}
          className="mt-3 flex min-w-0 items-start gap-1 text-sm text-muted-foreground hover:text-primary hover:underline"
        >
          <MapPin className="mt-0.5 size-4 shrink-0" />
          <span>
            {room.locality}, {room.city}
          </span>
        </Link>
        <RoomBadges badges={room.badges} />
        {room.locationShared === true && room.distanceKm != null && (
          <p className="mt-2 text-sm text-primary">
            {room.distanceKm.toFixed(1)} km away (straight line)
          </p>
        )}
        {owner && room.description && (
          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {room.description}
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <div>
            <strong className="text-xl">
              {formatRent(room.monthlyRentPaise)}
            </strong>
            <span className="text-xs text-muted-foreground">
              {" "}
              {t("/ month")}
            </span>
          </div>
          {owner && (
            <small className="text-xs text-muted-foreground">
              {t("Added")}{" "}
              {new Date(room.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </small>
          )}
        </div>
        {!owner && upcoming ? (
          <div
            className="mt-4 flex items-start gap-2"
            aria-label={t("Room actions")}
          >
            <div className="min-w-0 flex-1">
              <VacancySubscribeButton room={room} loggedIn={loggedIn} compact />
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>
        ) : actions ? (
          <div className="mt-4">{actions}</div>
        ) : null}
      </div>
    </Card>
  )
}
