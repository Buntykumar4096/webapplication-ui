"use client"

import { useLoadingProgress } from "@/components/shared/loading-progress"
import { useEffect, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { api } from "@/lib/api"
import { RoomImage } from "@/components/shared/room-image"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"

export function RoomGallery({
  id,
  cover,
  title,
  authenticated = false,
}: {
  id: number
  cover: string | null
  title: string
  authenticated?: boolean
}) {
  const t = useT()
  const [photos, setPhotos] = useState<string[]>(cover ? [cover] : [])
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useLoadingProgress(loading, "Loading photos…")
  useEffect(() => {
    const controller = new AbortController()
    api(
      `/properties/${id}/photos`,
      { signal: controller.signal },
      authenticated
    )
      .then((response) => response.json())
      .then((values: unknown) => {
        if (
          !Array.isArray(values) ||
          !values.every((value) => typeof value === "string")
        )
          throw new Error("Invalid photo list")
        setPhotos(values.length ? values : cover ? [cover] : [])
        setIndex(0)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [id, cover, attempt, authenticated])
  return (
    <div className="min-w-0 bg-muted">
      <div className="relative">
        <RoomImage
          src={photos[index] || null}
          alt={`${title} — ${index + 1}`}
          className="h-64 w-full sm:h-96"
        />
        {photos.length > 1 && (
          <>
            <Button
              variant="outline"
              size="icon"
              aria-label={t("Previous photo")}
              className="absolute top-1/2 left-2 -translate-y-1/2"
              onClick={() =>
                setIndex((index + photos.length - 1) % photos.length)
              }
            >
              <ChevronLeft className="size-5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label={t("Next photo")}
              className="absolute top-1/2 right-2 -translate-y-1/2"
              onClick={() => setIndex((index + 1) % photos.length)}
            >
              <ChevronRight className="size-5" />
            </Button>
            <span
              aria-live="polite"
              className="absolute right-3 bottom-3 rounded-md bg-card px-3 py-1 text-sm"
            >
              {index + 1} / {photos.length}
            </span>
          </>
        )}
      </div>
      {loading && (
        <p role="status" className="p-3 text-sm">
          {t("Loading photos…")}
        </p>
      )}
      {error && (
        <div role="alert" className="p-3 text-sm">
          {t("Unable to load all photos. Try again.")}{" "}
          <Button
            variant="link"
            onClick={() => {
              setError(false)
              setLoading(true)
              setAttempt(attempt + 1)
            }}
          >
            {t("Try again")}
          </Button>
        </div>
      )}
      {photos.length > 1 && (
        <div
          className="flex gap-2 overflow-x-auto p-3"
          aria-label={t("Room photos")}
        >
          {photos.map((photo, position) => (
            <button
              type="button"
              key={photo}
              className="w-16 shrink-0 overflow-hidden rounded border-2 data-[selected=true]:border-primary"
              data-selected={position === index}
              aria-label={`${t("Room photos")} ${position + 1}`}
              aria-pressed={position === index}
              onClick={() => setIndex(position)}
            >
              <RoomImage src={photo} alt="" className="h-14" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
