"use client"

import { useT } from "@/components/shared/app-preferences"

import { ChatOwner } from "@/components/features/communication/chat-owner"
import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Phone, Heart, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Alert } from "@/components/ui/alert"
import { RoomLocationDetails } from "./room-location-details"
import { RoomGallery } from "@/components/shared/room-gallery"
import { ownerContact } from "@/lib/rooms/room-api"
import { formatRent } from "@/lib/format"
import type { Room, User } from "@/types"

export function RoomDetails({
  room,
  user,
  saved,
  onSave,
  onClose,
  standalone = false,
}: {
  room: Room
  user: User | null
  saved: boolean
  onSave: () => void
  onClose: () => void
  standalone?: boolean
}) {
  const t = useT()

  const router = useRouter()
  const [phone, setPhone] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  async function showContact() {
    if (!user) {
      router.push("/account")
      return
    }
    setError("")
    setLoading(true)
    try {
      setPhone(await ownerContact(room.id))
    } catch {
      setError(t("The owner has not enabled phone contact for this room."))
    } finally {
      setLoading(false)
    }
  }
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
        {standalone ? (
          <h1 className="text-3xl font-bold">{room.title}</h1>
        ) : (
          <DialogTitle>{room.title}</DialogTitle>
        )}
        <p className="mt-3 flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="size-4" />
          {room.locality}, {room.city}
        </p>
        {(room.address || room.pinCode) && (
          <p className="mt-3 text-sm text-muted-foreground">
            {[room.address, room.pinCode].filter(Boolean).join(" · ")}
          </p>
        )}
        <p role="status" className="my-3 rounded-lg bg-muted p-3 font-semibold">
          {t(room.status === "BOOKED" ? "Booked / Unavailable" : "Available")}
        </p>
        <RoomLocationDetails room={room} />
        <p className="my-6 text-2xl font-bold">
          {formatRent(room.monthlyRentPaise)}
          <small className="text-sm font-normal text-muted-foreground">
            {" "}
            {t("/ month")}
          </small>
        </p>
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
          <p className="text-sm">
            {room.negotiable
              ? "Negotiable rent / बातचीत संभव"
              : "Fixed rent / तय किराया"}
          </p>
          <ChatOwner
            roomId={room.id}
            loggedIn={!!user}
            negotiable={room.negotiable === true}
          />
          {phone ? (
            <Button asChild size="lg">
              <a href={`tel:${phone}`}>
                <Phone className="size-4" />
                {t("Call")} {phone}
              </a>
            </Button>
          ) : (
            <Button
              size="lg"
              disabled={loading}
              onClick={() => void showContact()}
            >
              {loading ? t("Loading contact…") : t("Show owner contact")}
            </Button>
          )}
          <Button
            variant="outline"
            size="lg"
            onClick={onSave}
            disabled={room.status === "BOOKED"}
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
          {!standalone && (
            <Link
              href={`/rooms/${room.id}`}
              className="text-center text-sm text-primary underline"
            >
              {t("Open room page")}
            </Link>
          )}
          {error && <Alert>{error}</Alert>}
        </div>
      </div>
    </>
  )
  if (standalone)
    return (
      <article className="mx-auto grid max-w-6xl overflow-hidden rounded-xl border border-border bg-card md:grid-cols-2">
        {content}
      </article>
    )
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-w-3xl sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {content}
      </DialogContent>
    </Dialog>
  )
}
