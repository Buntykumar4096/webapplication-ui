"use client"
import { useState } from "react"
import { MapPin, Navigation } from "lucide-react"
import { RoomMap } from "@/components/shared/room-map"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"
import { distanceKm } from "@/lib/rooms/distance"
import type { Room } from "@/types"
export function RoomLocationDetails({ room }: { room: Room }) {
  const t = useT(),
    [showMap, setShowMap] = useState(false),
    [distance, setDistance] = useState<number | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  if (
    room.locationShared !== true ||
    room.latitude == null ||
    room.longitude == null
  )
    return null
  const point = { latitude: room.latitude, longitude: room.longitude }
  const shown = distance ?? room.distanceKm
  const target = point.latitude + "," + point.longitude
  function locate() {
    if (!navigator.geolocation) {
      setError(
        "Device location is unavailable. Turn on location services and try again."
      )
      return
    }
    setBusy(true)
    setError("")
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setDistance(
          distanceKm(
            {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            },
            point
          )
        )
        setBusy(false)
      },
      (failure) => {
        setBusy(false)
        setError(
          failure.code === 1
            ? "Allow location access to calculate the distance from you."
            : "Your location could not be found. Please try again."
        )
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }
    )
  }
  return (
    <section
      className="my-5 grid gap-3 rounded-lg border border-border p-3"
      aria-label={t("Room map location")}
    >
      <h3 className="flex items-center gap-2 font-semibold">
        <MapPin className="size-4" />
        {t("Room location")}
      </h3>
      {shown != null && (
        <p role="status" className="text-sm font-semibold text-primary">
          {t("Approximate distance from you")}: {shown.toFixed(1)} km{" "}
          <span className="block text-xs font-normal text-muted-foreground">
            {t("Straight-line distance. Road travel distance may differ.")}
          </span>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={busy} onClick={locate}>
          <Navigation className="size-4" />
          {t(busy ? "Getting location…" : "Distance from my location")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowMap((v) => !v)}
        >
          {t(showMap ? "Hide map" : "Show room on map")}
        </Button>
      </div>
      {showMap && <RoomMap point={point} />}
      <a
        href={
          "https://www.google.com/maps/dir/?api=1&destination=" +
          encodeURIComponent(target)
        }
        target="_blank"
        rel="noreferrer"
        className="text-sm font-semibold text-primary underline"
      >
        {t("Open map and directions")}
      </a>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(error)}
        </p>
      )}
    </section>
  )
}
