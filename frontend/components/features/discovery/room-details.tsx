"use client"

import { useT } from "@/components/shared/app-preferences"

import { RoomAvailabilityInfo } from "@/components/shared/room-availability"
import { VacancyActions } from "@/components/features/rooms/vacancy-actions"
import {
  acceptsEnquiries,
  availabilityLabel,
  roomAvailability,
} from "@/lib/rooms/availability"
import { ChatOwner } from "@/components/features/communication/chat-owner"
import { RoomBadges } from "@/components/shared/room-badges"
import Link from "next/link"
import { Heart, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { RoomLocationDetails } from "./room-location-details"
import { RoomGallery } from "@/components/shared/room-gallery"
import { formatRent } from "@/lib/format"
import type { Room, User } from "@/types"

export function RoomDetails({
  room,
  user,
  saved,
  onSave,
  intent,
}: {
  room: Room
  user: User | null
  saved: boolean
  onSave: () => void
  intent?: string | null
}) {
  const t = useT()

  if (!user) return null
  const content = (
    <>
      <RoomGallery
        id={room.id}
        cover={room.imageUrl}
        title={room.title}
        authenticated={!!user}
      />
      <div className="min-w-0 p-4 break-words sm:p-6 sm:py-10">
        <p className="mb-3 text-xs font-bold tracking-wide text-primary">
          {t(room.type)}
        </p>
        <h1 className="text-3xl font-bold">{room.title}</h1>
        <p className="mt-3 flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="size-4" />
          {room.locality}, {room.city}
        </p>
        <RoomBadges badges={room.badges} />
        {(room.address || room.pinCode) && (
          <p className="mt-3 text-sm text-muted-foreground">
            {[room.address, room.pinCode].filter(Boolean).join(" · ")}
          </p>
        )}
        <p role="status" className="my-3 rounded-lg bg-muted p-3 font-semibold">
          {t(availabilityLabel(room))}
        </p>
        <RoomAvailabilityInfo room={room} />
        <RoomLocationDetails room={room} />
        <p className="my-6 text-2xl font-bold">
          {formatRent(room.monthlyRentPaise)}
          <small className="text-sm font-normal text-muted-foreground">
            {" "}
            {t("/ month")}
          </small>
        </p>
        <section
          aria-label={t("Contact owner")}
          className="mb-6 space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4"
        >
          {acceptsEnquiries(room) && (
            <ChatOwner
              key={room.id}
              roomId={room.id}
              loggedIn={!!user}
              available={acceptsEnquiries(room)}
              intent={intent}
            />
          )}
          <VacancyActions room={room} />
        </section>
        {room.description && (
          <section
            className="mb-6 rounded-lg border border-border bg-muted/50 p-4"
            aria-label={t("Owner note")}
          >
            <h3 className="mb-2 font-semibold text-foreground">
              {t("Owner note")}
            </h3>
            <p className="text-sm leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
              {room.description}
            </p>
          </section>
        )}
        <div className="grid gap-3">
          <Button
            variant="outline"
            size="lg"
            onClick={onSave}
            disabled={roomAvailability(room).status === "OCCUPIED"}
            aria-pressed={saved}
          >
            <Heart className="size-4" fill={saved ? "currentColor" : "none"} />
            {saved ? t("Saved") : t("Save room")}
          </Button>
          <Link
            href={"/feedback?room=" + room.id}
            className="text-center text-sm text-primary underline"
          >
            {t("Report this room")}
          </Link>
        </div>
      </div>
    </>
  )
  return (
    <article className="mx-auto grid max-w-6xl overflow-hidden rounded-xl border border-border bg-card md:grid-cols-2">
      {content}
    </article>
  )
}
