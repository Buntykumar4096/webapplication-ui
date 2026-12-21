"use client"
import {
  availabilityLabel,
  expectedDateLabel,
  roomAvailability,
} from "@/lib/rooms/availability"
import { VacancySubscribeButton } from "@/components/features/rooms/vacancy-actions"
import { RoomBadges } from "@/components/shared/room-badges"
import { cn } from "@/lib/utils"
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
  desktopLayout = false,
}: {
  room: Room
  saved?: boolean
  onSave?: () => void
  owner?: boolean
  actions?: ReactNode
  loggedIn?: boolean
  desktopLayout?: boolean
}) {
  const t = useT(),
    href = "/rooms/" + room.id,
    availability = roomAvailability(room),
    upcoming = availability.status === "UPCOMING_VACANCY"
  return (
    <Card
      role="article"
      aria-label={room.title}
      className={
        "relative " +
        (owner ? "overflow-visible" : "overflow-hidden") +
        (desktopLayout ? " sm:flex sm:h-full sm:flex-col" : "")
      }
    >
      <Link
        href={href}
        aria-label={"View " + room.title}
        className="block overflow-hidden rounded-t-xl focus-visible:outline-2 focus-visible:outline-ring"
      >
        <RoomImage
          src={room.imageUrl}
          alt={room.title}
          className={"h-56 w-full" + (desktopLayout ? " sm:h-44" : "")}
        />
      </Link>
      {(owner || upcoming || desktopLayout) && (
        <span
          data-testid="owner-availability"
          className={
            (!owner && !upcoming ? "hidden sm:block " : "") +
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
      <div
        className={cn(
          "min-w-0 p-4 break-words sm:p-5",
          desktopLayout && "sm:flex sm:flex-1 sm:flex-col sm:p-3"
        )}
      >
        {desktopLayout && !owner && (
          <div className="hidden items-center justify-between gap-2 sm:flex">
            <div>
              <strong className="text-xl">
                {formatRent(room.monthlyRentPaise).replace(/\.00$/, "")}
              </strong>
              <span className="text-xs text-muted-foreground">
                {t("/ month")}
              </span>
            </div>
            <span className="rounded-lg border border-primary/10 bg-primary/10 px-2 py-1 text-xs font-bold text-primary">
              {t(
                room.type === "Paying Guest (PG)"
                  ? "PG"
                  : room.type === "Double Sharing Room"
                    ? "Sharing"
                    : room.type
              )}
            </span>
          </div>
        )}
        <p
          className={
            "text-xs font-bold tracking-wide text-primary" +
            (desktopLayout ? " sm:hidden" : "")
          }
        >
          {t(room.type)}
        </p>
        <h2
          className={
            "mt-2 text-xl font-bold break-words" +
            (desktopLayout ? " sm:mt-1 sm:text-base" : "")
          }
        >
          <Link
            href={href}
            className="hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            {room.title}
          </Link>
        </h2>
        <Link
          href={href}
          className={
            "mt-3 flex min-w-0 items-start gap-1 text-sm text-muted-foreground hover:text-primary hover:underline" +
            (desktopLayout ? " sm:mt-2" : "")
          }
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
        <div
          className={
            "mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4" +
            (desktopLayout && !owner ? " sm:hidden" : "")
          }
        >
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
            className={
              "mt-4 flex items-start gap-2" +
              (desktopLayout ? " sm:mt-auto sm:pt-3" : "")
            }
            aria-label={t("Room actions")}
          >
            <div className="min-w-0 flex-1">
              <VacancySubscribeButton
                room={room}
                loggedIn={loggedIn}
                compact
                desktop={desktopLayout}
              />
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>
        ) : desktopLayout && !owner ? (
          <div className="mt-4 sm:mt-auto sm:pt-3">
            <div className="sm:hidden">{actions}</div>
            <div className="hidden items-start gap-2 sm:flex">
              <Button asChild className="h-11 flex-1">
                <Link href={href}>{t("Details")}</Link>
              </Button>
              {actions && <div className="shrink-0">{actions}</div>}
            </div>
          </div>
        ) : actions ? (
          <div className="mt-4">{actions}</div>
        ) : null}
      </div>
    </Card>
  )
}
