"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useT } from "@/components/shared/app-preferences"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Alert } from "@/components/ui/alert"
import { AvailabilityFields } from "./availability-fields"
import {
  roomAvailability,
  availabilityPayload,
  expectedDateLabel,
} from "@/lib/rooms/availability"
import { updateRoomAvailability } from "@/lib/rooms/room-api"
import { api } from "@/lib/api"
import type { Room } from "@/types"
type Interest = {
  subscribers: { name: string }[]
  subscriberCount: number
  enquiryCount: number
  visits: { id: number; name: string; requestedFor: string; status: string }[]
}
export function ManageAvailability({
  room,
  onClose,
  onSaved,
}: {
  room: Room
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const t = useT(),
    [value, setValue] = useState(() => roomAvailability(room)),
    [interest, setInterest] = useState<Interest | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  useEffect(() => {
    const controller = new AbortController()
    api(
      "/owner/properties/" + room.id + "/interest",
      { signal: controller.signal },
      true
    )
      .then((r) => r.json())
      .then(setInterest)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message)
      })
    return () => controller.abort()
  }, [room.id])
  async function save() {
    setBusy(true)
    setError("")
    try {
      await updateRoomAvailability(room.id, availabilityPayload(value))
      await onSaved()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.")
    } finally {
      setBusy(false)
    }
  }
  async function visitAction(id: number, status: string) {
    setBusy(true)
    setError("")
    try {
      await api(
        "/properties/" + room.id + "/visits/" + id,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
        true
      )
      setInterest(
        await (
          await api("/owner/properties/" + room.id + "/interest", {}, true)
        ).json()
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogTitle>{t("Manage availability")}</DialogTitle>
        <DialogDescription>
          {room.title}
          {value.expectedDate
            ? " · " +
              t("Expected") +
              ": " +
              expectedDateLabel(value.expectedDate)
            : ""}
        </DialogDescription>
        <AvailabilityFields value={value} onChange={setValue} />
        {roomAvailability(room).status === "UPCOMING_VACANCY" && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                setValue({
                  ...value,
                  status: "AVAILABLE_NOW",
                  expectedDate: null,
                  advanceVisits: false,
                  occupantConsent: false,
                })
              }
            >
              {t("Confirm available now")}
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                setValue({
                  ...value,
                  status: "OCCUPIED",
                  expectedDate: null,
                  advanceVisits: false,
                  occupantConsent: false,
                })
              }
            >
              {t("Cancel upcoming vacancy")}
            </Button>
          </div>
        )}
        {error && <Alert>{t(error)}</Alert>}
        <Button disabled={busy} onClick={() => void save()}>
          {t(busy ? "Saving…" : "Save availability")}
        </Button>
        {interest && (
          <section className="space-y-3 border-t pt-4">
            <h3 className="font-semibold">
              {t("Interested seekers & visits")}
            </h3>
            <p className="text-sm">
              {interest.subscriberCount} {t("vacancy alert subscribers")} ·{" "}
              <Link
                href={"/messages?room=" + room.id}
                className="text-primary underline"
              >
                {interest.enquiryCount} {t("enquiries")}
              </Link>
            </p>
            {!!interest.subscribers.length && (
              <ul className="flex flex-wrap gap-2 text-sm">
                {interest.subscribers.map((s, i) => (
                  <li key={i} className="rounded-full bg-muted px-2 py-1">
                    {s.name}
                  </li>
                ))}
              </ul>
            )}
            {interest.visits.map((v) => (
              <div
                key={v.id}
                className="space-y-2 rounded-lg border p-3 text-sm"
              >
                <p className="font-semibold">{v.name}</p>
                <p>
                  {v.requestedFor.replace("T", " ")} IST · {t(v.status)}
                </p>
                {["PENDING", "CONFIRMED"].includes(v.status) && (
                  <div className="flex flex-wrap gap-2">
                    {v.status === "PENDING" && (
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => void visitAction(v.id, "CONFIRMED")}
                      >
                        {t("Confirm visit")}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void visitAction(
                          v.id,
                          v.status === "PENDING" ? "DECLINED" : "CANCELLED"
                        )
                      }
                    >
                      {t(
                        v.status === "PENDING"
                          ? "Decline visit"
                          : "Cancel visit"
                      )}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </section>
        )}
      </DialogContent>
    </Dialog>
  )
}
