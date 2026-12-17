"use client"
import { useState } from "react"
import { RoomMap } from "@/components/shared/room-map"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/ui/field"
import { Alert } from "@/components/ui/alert"
import { api } from "@/lib/api"
import { useT } from "@/components/shared/app-preferences"
import type { Coordinates } from "@/types"
type Place = Coordinates & { label: string }
export function RoomMapPicker({
  initial,
  query,
  onChoose,
  onCancel,
}: {
  initial: Coordinates | null
  query: string
  onChoose: (point: Coordinates) => void
  onCancel: () => void
}) {
  const t = useT(),
    [point, setPoint] = useState(initial),
    [search, setSearch] = useState(query),
    [results, setResults] = useState<Place[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  async function find() {
    if (search.trim().length < 2) {
      setError("Enter the room address, city or locality.")
      return
    }
    setBusy(true)
    setError("")
    try {
      const values: Place[] = await (
        await api(
          "/locations/search?q=" + encodeURIComponent(search.trim()),
          {},
          true
        )
      ).json()
      setResults(values)
      if (!values.length)
        setError(
          "No matching address found. Try another locality or choose a point on the map."
        )
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Address search unavailable. You can still choose a point on the map."
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mt-4 grid min-w-0 gap-3 rounded-lg border border-border bg-card p-3">
      <p className="text-sm text-muted-foreground">
        {t(
          "Search where the room is, then tap the map or drag the pin to the exact building. Your current location is not required."
        )}
      </p>
      <Field id="room-map-search" label={t("Room address or locality")}>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="room-map-search"
            value={search}
            maxLength={200}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                void find()
              }
            }}
            placeholder={t("City, locality or room address")}
          />
          <Button disabled={busy} onClick={() => void find()}>
            {t(busy ? "Searching…" : "Find on map")}
          </Button>
        </div>
      </Field>
      {error && <Alert>{t(error)}</Alert>}
      {results.length > 0 && (
        <ul className="grid max-h-48 gap-1 overflow-auto">
          {results.map((result, index) => (
            <li key={index}>
              <Button
                variant="ghost"
                className="h-auto w-full justify-start text-left text-sm whitespace-normal"
                onClick={() => {
                  setPoint({
                    latitude: result.latitude,
                    longitude: result.longitude,
                  })
                  setResults([])
                }}
              >
                {result.label}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <RoomMap point={point} onChange={setPoint} />
      {point && (
        <p role="status" className="text-sm text-primary">
          {t("Room pin selected")}: {point.latitude.toFixed(5)},{" "}
          {point.longitude.toFixed(5)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={!point}
          onClick={() => {
            if (point) onChoose(point)
          }}
        >
          {t("Use this room location")}
        </Button>
        <Button variant="outline" onClick={onCancel}>
          {t("Cancel")}
        </Button>
      </div>
    </div>
  )
}
