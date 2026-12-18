"use client"

import { useT } from "@/components/shared/app-preferences"

import { Heart, MapPin, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { RoomImage } from "@/components/shared/room-image"
import { formatRent } from "@/lib/format"
import type { Room } from "@/types"

export function RoomCard({
  room,
  saved,
  onSave,
  onView,
  owner = false,
}: {
  room: Room
  saved?: boolean
  onSave?: () => void
  onView?: () => void
  owner?: boolean
}) {
  const t = useT()

  return (
    <Card className="relative overflow-hidden">
      {onView ? (
        <Button
          variant="ghost"
          className="block h-auto w-full rounded-none p-0"
          aria-label={`View ${room.title}`}
          onClick={onView}
        >
          <RoomImage
            src={room.imageUrl}
            alt={room.title}
            className="h-56 w-full"
          />
        </Button>
      ) : (
        <RoomImage
          src={room.imageUrl}
          alt={room.title}
          className="h-56 w-full"
        />
      )}
      {onSave && (
        <Button
          variant="outline"
          size="icon"
          className="absolute top-3 right-3 rounded-full"
          aria-label={saved ? `Unsave ${room.title}` : `Save ${room.title}`}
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
        {onView ? (
          <Button
            variant="link"
            className="mt-2 h-auto max-w-full min-w-0 justify-start px-0 py-0 text-left text-xl font-bold break-all whitespace-normal text-foreground"
            onClick={onView}
          >
            {room.title}
          </Button>
        ) : (
          <h2 className="mt-2 text-xl font-bold break-words">{room.title}</h2>
        )}
        <p className="mt-3 flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="size-4 shrink-0" />
          {room.locality}, {room.city}
        </p>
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
          {onView && (
            <Button
              variant="link"
              className="h-auto p-0 text-xs"
              onClick={onView}
            >
              {t("View details")}
              <ArrowRight className="size-4" />
            </Button>
          )}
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
      </div>
    </Card>
  )
}
