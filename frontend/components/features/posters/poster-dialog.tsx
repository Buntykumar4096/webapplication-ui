"use client"

import Image from "next/image"
import { useEffect, useState } from "react"
import { Download, Printer, Share2 } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { normalizeBadges, badgeLabel, roomBadges } from "@/config/room-badges"
import { Button } from "@/components/ui/button"
import { SelectField } from "@/components/ui/select-field"
import { Field } from "@/components/ui/field"
import { Alert } from "@/components/ui/alert"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { useT } from "@/components/shared/app-preferences"
import { api } from "@/lib/api"
import {
  renderPoster,
  canvasPdf,
  canvasPng,
  downloadBlob,
  printPoster,
  roomPublicUrl,
  publicSiteOrigin,
  type PosterSize,
  type PosterTone,
} from "@/lib/posters/poster"
import type { Room } from "@/types"

export default function PosterDialog({
  roomId,
  onClose,
}: {
  roomId: number
  onClose: () => void
}) {
  const t = useT()
  const [posterBadges, setPosterBadges] = useState<string[] | null>(null)
  const [room, setRoom] = useState<Room | null>(null)
  const [size, setSize] = useState<PosterSize>("A4")
  const [tone, setTone] = useState<PosterTone>("color")
  const [preview, setPreview] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const [visits, setVisits] = useState<number | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const controller = new AbortController()
    api(
      `/owner/properties/${roomId}/poster`,
      { signal: controller.signal },
      true
    )
      .then((r) => r.json())
      .then((value: Room) => {
        if (!controller.signal.aborted) setRoom(value)
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Unable to load your room. Please try again.")
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    api(
      `/owner/properties/${roomId}/qr-stats`,
      { signal: controller.signal },
      true
    )
      .then((r) => r.json())
      .then((value) => {
        if (!controller.signal.aborted) setVisits(value.last30Days)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [roomId, attempt])
  useEffect(() => {
    if (!room) return
    let active = true
    renderPoster(
      room,
      size,
      tone,
      publicSiteOrigin(),
      posterBadges ?? undefined
    )
      .then((value) => {
        if (active) {
          setPreview(value.toDataURL("image/png"))
          setError("")
        }
      })
      .catch(() => {
        if (active) setError("Unable to generate the poster. Please try again.")
      })
    return () => {
      active = false
    }
  }, [room, size, tone, attempt, posterBadges])
  async function exportPoster(kind: "pdf" | "png" | "print" | "share") {
    if (!room || busy) return
    setBusy(true)
    setError("")
    setNotice("")
    try {
      // Revalidate ownership/status and use latest stored details for every export.
      const latest: Room = await (
        await api(`/owner/properties/${roomId}/poster`, {}, true)
      ).json()
      const image = await renderPoster(
        latest,
        size,
        tone,
        publicSiteOrigin(),
        posterBadges ?? undefined
      )
      setRoom(latest)
      const name = `Kamrawala-To-Let-${roomId}-${size}-${tone}`
      if (kind === "pdf") downloadBlob(canvasPdf(image, size), name + ".pdf")
      else if (kind === "png")
        downloadBlob(await canvasPng(image), name + ".png")
      else if (kind === "print") printPoster(image, size)
      else {
        const file = new File([await canvasPng(image)], name + ".png", {
          type: "image/png",
        })
        if (navigator.canShare?.({ files: [file] }) && navigator.share)
          await navigator.share({
            files: [file],
            title: "Kamrawala To-Let",
            text: roomPublicUrl(roomId, publicSiteOrigin()),
          })
        else {
          downloadBlob(file, name + ".png")
          setNotice(
            "Poster downloaded. Attach it in WhatsApp or use the WhatsApp link below."
          )
        }
      }
    } catch (failure) {
      if (!(failure instanceof DOMException && failure.name === "AbortError"))
        setError("Unable to export the poster. Please try again.")
    } finally {
      setBusy(false)
    }
  }
  const link = room ? roomPublicUrl(room.id, publicSiteOrigin()) : ""
  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value) onClose()
      }}
    >
      <DialogContent className="max-w-4xl p-5 sm:p-7">
        <DialogTitle>{t("Generate To-Let Poster")}</DialogTitle>
        <DialogDescription className="mt-2">
          {t(
            "Download a print-ready poster. The QR link stays the same when room details change."
          )}
        </DialogDescription>
        {loading && (
          <p role="status" className="mt-4">
            {t("Loading room details…")}
          </p>
        )}
        {error && <Alert className="mt-4">{t(error)}</Alert>}
        {error && (
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => {
              setError("")
              setLoading(!room)
              setAttempt((value) => value + 1)
            }}
          >
            {t("Try again")}
          </Button>
        )}
        {room && (
          <>
            {room.moderationStatus !== "APPROVED" && (
              <p role="status" className="mt-4 rounded-lg bg-muted p-3 text-sm">
                {t(
                  "This listing is not public. Its QR page will not show room details until the restriction is removed."
                )}
              </p>
            )}
            {room.status === "BOOKED" && (
              <p role="status" className="mt-3 font-semibold">
                {t("Booked / Unavailable")}
              </p>
            )}
            <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="min-w-0">
                <div className="grid grid-cols-2 gap-3">
                  <Field id="poster-size" label={t("Paper size")}>
                    <SelectField
                      id="poster-size"
                      value={size}
                      onValueChange={(value) => {
                        setPreview("")
                        setSize(value as PosterSize)
                      }}
                      options={[
                        { value: "A4", label: "A4" },
                        { value: "A5", label: "A5" },
                        { value: "A4-2", label: "A4 - 2 half-page posters" },
                      ]}
                    />
                  </Field>
                  <Field id="poster-tone" label={t("Poster color")}>
                    <SelectField
                      id="poster-tone"
                      value={tone}
                      onValueChange={(value) => {
                        setPreview("")
                        setTone(value as PosterTone)
                      }}
                      options={[
                        { value: "color", label: t("Color") },
                        { value: "mono", label: t("Ink-saving black & white") },
                      ]}
                    />
                  </Field>
                </div>
                {roomBadges.length > 0 && (
                  <fieldset className="mt-5 space-y-2">
                    <legend className="mb-2 font-semibold">
                      {t("Highlights on poster")}
                    </legend>
                    {[
                      ...roomBadges,
                      ...normalizeBadges(room.badges).filter((b) =>
                        b.startsWith("Other: ")
                      ),
                    ].map((badge, index) => (
                      <Label
                        key={badge}
                        htmlFor={`poster-badge-${index}`}
                        className="flex items-center gap-3"
                      >
                        <Checkbox
                          id={`poster-badge-${index}`}
                          checked={(
                            posterBadges ?? normalizeBadges(room.badges)
                          ).includes(badge)}
                          onCheckedChange={(checked) =>
                            setPosterBadges((previous) => {
                              const values =
                                previous ?? normalizeBadges(room.badges)
                              return checked === true
                                ? [...values, badge]
                                : values.filter((v) => v !== badge)
                            })
                          }
                        />
                        {t(badgeLabel(badge))}
                      </Label>
                    ))}
                  </fieldset>
                )}
                <div className="mt-5 grid gap-3">
                  <Button
                    disabled={!preview || busy}
                    onClick={() => void exportPoster("pdf")}
                  >
                    <Download className="size-4" />
                    {t(busy ? "Please wait…" : "Download PDF")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!preview || busy}
                    onClick={() => void exportPoster("png")}
                  >
                    {t("Download PNG")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!preview || busy}
                    onClick={() => void exportPoster("print")}
                  >
                    <Printer className="size-4" />
                    {t("Print poster")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!preview || busy}
                    onClick={() => void exportPoster("share")}
                  >
                    <Share2 className="size-4" />
                    {t("Share poster")}
                  </Button>
                  <Button asChild variant="secondary">
                    <a
                      target="_blank"
                      rel="noopener noreferrer"
                      href={`https://wa.me/?text=${encodeURIComponent(`${room.type} · ₹${room.monthlyRentPaise / 100}/month · ${room.locality}, ${room.city}\n${link}`)}`}
                    >
                      {t("Share on WhatsApp")}
                    </a>
                  </Button>
                </div>
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 block text-sm break-all text-primary underline"
                >
                  {link}
                </a>
                {visits !== null && (
                  <p className="mt-3 text-sm">
                    {t("QR visits in the last 30 days")}: {visits}
                  </p>
                )}
                <p className="mt-3 text-sm text-muted-foreground">
                  {t(
                    "Print at actual size (100%). Keep the QR clear and avoid folds, glare or cropping."
                  )}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t(
                    "WhatsApp shares the room link. Share poster sends the image on supported phones."
                  )}
                </p>
                {notice && (
                  <p role="status" className="mt-3 text-sm text-primary">
                    {t(notice)}
                  </p>
                )}
              </div>
              <div className="min-w-0 rounded-lg border border-border bg-white p-2">
                {preview ? (
                  <Image
                    data-testid="poster-preview"
                    src={preview}
                    alt="Kamrawala To-Let poster preview"
                    width={size !== "A5" ? 2480 : 1748}
                    height={size !== "A5" ? 3508 : 2480}
                    className="h-auto w-full"
                    unoptimized
                  />
                ) : (
                  <p role="status" className="p-4 text-center text-black">
                    {t("Generating poster…")}
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
