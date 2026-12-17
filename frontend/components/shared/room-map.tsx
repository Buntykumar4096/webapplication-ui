"use client"
import { useEffect, useRef, useState } from "react"
import type { Map as LeafletMap, Marker } from "leaflet"
import "leaflet/dist/leaflet.css"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"
import type { Coordinates } from "@/types"
export function RoomMap({
  point,
  onChange,
}: {
  point: Coordinates | null
  onChange?: (point: Coordinates) => void
}) {
  const t = useT(),
    element = useRef<HTMLDivElement>(null),
    map = useRef<LeafletMap | null>(null),
    marker = useRef<Marker | null>(null),
    change = useRef(onChange),
    latest = useRef(point),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false)
  useEffect(() => {
    change.current = onChange
    latest.current = point
  }, [onChange, point])
  useEffect(() => {
    let active = true
    let observer: ResizeObserver | undefined
    import("leaflet")
      .then((L) => {
        if (!active || !element.current) return
        const center = latest.current
        const instance = L.map(element.current, {
          scrollWheelZoom: false,
          attributionControl: true,
        }).setView(
          center ? [center.latitude, center.longitude] : [20.5937, 78.9629],
          center ? 15 : 5
        )
        map.current = instance
        instance.attributionControl.setPrefix(false)
        L.tileLayer(
          process.env.NEXT_PUBLIC_MAP_TILE_URL ||
            "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 19,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
          }
        ).addTo(instance)
        const icon = L.divIcon({
          className: "room-map-pin",
          html: '<span style="display:block;width:22px;height:22px;border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#286d58;box-shadow:0 1px 6px #0008"></span>',
          iconSize: [22, 22],
          iconAnchor: [11, 22],
        })
        const pin = L.marker(
          center ? [center.latitude, center.longitude] : [20.5937, 78.9629],
          {
            icon,
            draggable: !!change.current,
            keyboard: true,
            title: "Room location",
          }
        )
        marker.current = pin
        if (center) pin.addTo(instance)
        if (change.current) {
          instance.on("click", (event) =>
            change.current?.({
              latitude: event.latlng.lat,
              longitude: event.latlng.wrap().lng,
            })
          )
          pin.on("dragend", () => {
            const p = pin.getLatLng().wrap()
            change.current?.({ latitude: p.lat, longitude: p.lng })
          })
        }
        observer = new ResizeObserver(() => instance.invalidateSize())
        observer.observe(element.current)
        instance.invalidateSize()
        setReady(true)
      })
      .catch(() => {
        if (active) setError("Map could not load. Please retry.")
      })
    return () => {
      active = false
      observer?.disconnect()
      map.current?.remove()
      map.current = null
      marker.current = null
    }
  }, [])
  useEffect(() => {
    if (!ready || !map.current || !marker.current) return
    if (point) {
      const current = map.current.getCenter()
      marker.current
        .setLatLng([point.latitude, point.longitude])
        .addTo(map.current)
      if (
        Math.abs(current.lat - point.latitude) > 0.0001 ||
        Math.abs(current.lng - point.longitude) > 0.0001
      )
        map.current.setView(
          [point.latitude, point.longitude],
          Math.max(15, map.current.getZoom())
        )
    } else marker.current.remove()
  }, [point, ready])
  return (
    <div className="min-w-0">
      <div
        ref={element}
        role="application"
        aria-label={t("Room location map")}
        className="relative isolate z-0 h-64 w-full rounded-lg border border-border bg-muted"
      />
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t(error)}
        </p>
      )}
      {onChange && (
        <Button
          variant="outline"
          size="sm"
          className="mt-2"
          disabled={!ready}
          onClick={() => {
            const p = map.current?.getCenter().wrap()
            if (p) onChange({ latitude: p.lat, longitude: p.lng })
          }}
        >
          {t("Place pin at map centre")}
        </Button>
      )}
    </div>
  )
}
