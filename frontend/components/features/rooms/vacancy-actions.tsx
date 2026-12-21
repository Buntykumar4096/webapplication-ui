"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Bell, BellOff, CalendarClock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/ui/field"
import { useT } from "@/components/shared/app-preferences"
import { api } from "@/lib/api"
import { roomAvailability } from "@/lib/rooms/availability"
import type { Room } from "@/types"
type Visit = { id: number; requestedFor: string; status: string }
type State = { subscribed: boolean; owner: boolean; visits: Visit[] }
async function subscription(id: number, enabled: boolean) {
  await api(
    "/properties/" + id + "/vacancy/subscription",
    { method: enabled ? "PUT" : "DELETE" },
    true
  )
}
export function VacancySubscribeButton({
  room,
  loggedIn,
  compact = false,
  desktop = false,
}: {
  room: Room
  loggedIn: boolean
  compact?: boolean
  desktop?: boolean
}) {
  const t = useT(),
    router = useRouter(),
    [subscribed, setSubscribed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  return (
    <div>
      <Button
        className={
          "h-11 w-full min-w-0 px-2 text-sm" +
          (desktop
            ? " sm:bg-primary sm:text-primary-foreground sm:hover:bg-primary/90"
            : "")
        }
        aria-label={t(
          subscribed ? "Unsubscribe from vacancy alerts" : "Notify Me"
        )}
        title={t(subscribed ? "Unsubscribe from vacancy alerts" : "Notify Me")}
        variant="secondary"
        disabled={busy}
        onClick={async () => {
          if (!loggedIn) {
            router.push(
              "/account?returnTo=" + encodeURIComponent("/rooms/" + room.id)
            )
            return
          }
          setBusy(true)
          setError("")
          try {
            await subscription(room.id, !subscribed)
            setSubscribed(!subscribed)
          } catch (e) {
            setError(e instanceof Error ? e.message : "Please try again.")
          } finally {
            setBusy(false)
          }
        }}
      >
        {subscribed ? (
          <BellOff className="size-4" />
        ) : (
          <Bell className="size-4" />
        )}
        {t(
          subscribed
            ? compact
              ? "Subscribed"
              : "Unsubscribe from vacancy alerts"
            : "Notify Me"
        )}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t(error)}
        </p>
      )}
    </div>
  )
}
export function VacancyActions({ room }: { room: Room }) {
  const t = useT(),
    a = roomAvailability(room),
    [state, setState] = useState<State | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [choosing, setChoosing] = useState(false),
    [when, setWhen] = useState(""),
    [notice, setNotice] = useState("")
  useEffect(() => {
    const controller = new AbortController()
    api(
      "/properties/" + room.id + "/vacancy",
      { signal: controller.signal },
      true
    )
      .then((r) => r.json())
      .then(setState)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message)
      })
    return () => controller.abort()
  }, [room.id])
  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError("")
    try {
      await action()
      setState(
        await (
          await api("/properties/" + room.id + "/vacancy", {}, true)
        ).json()
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.")
    } finally {
      setBusy(false)
    }
  }
  if (state?.owner) return null
  return (
    <section
      id="vacancy-alerts"
      className="space-y-3"
      aria-label={t("Vacancy alerts")}
    >
      {(a.status === "UPCOMING_VACANCY" || state?.subscribed) && (
        <Button
          disabled={busy || !state}
          variant="secondary"
          className="w-full"
          onClick={() =>
            void run(() => subscription(room.id, !state?.subscribed))
          }
        >
          {state?.subscribed ? (
            <BellOff className="size-4" />
          ) : (
            <Bell className="size-4" />
          )}
          {t(
            state?.subscribed ? "Unsubscribe from vacancy alerts" : "Notify Me"
          )}
        </Button>
      )}
      {a.status === "UPCOMING_VACANCY" && a.advanceVisits && (
        <Button
          disabled={busy || !state}
          variant="outline"
          className="w-full"
          onClick={() => setChoosing(!choosing)}
        >
          <CalendarClock className="size-4" />
          {t("Schedule Visit")}
        </Button>
      )}
      {choosing && (
        <form
          className="space-y-3 rounded-lg border p-3"
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              await api(
                "/properties/" + room.id + "/visits",
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    requestedFor: when.length === 16 ? when + ":00" : when,
                  }),
                },
                true
              )
              setChoosing(false)
              setNotice(
                "Visit request sent. Wait for owner confirmation; this does not reserve the room."
              )
            })
          }}
        >
          <Field
            id="visit-time"
            label={t("Preferred visit time (India time)")}
            required
          >
            <Input
              id="visit-time"
              type="datetime-local"
              required
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          </Field>
          <p className="text-xs text-muted-foreground">
            {t(
              "Visits require owner confirmation and the current occupant’s consent. No reservation is created."
            )}
          </p>
          <Button disabled={busy} type="submit">
            {t("Request visit")}
          </Button>
        </form>
      )}
      {state?.visits.map((v) => (
        <div
          key={v.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
        >
          <span>
            {v.requestedFor.replace("T", " ")} IST · {t(v.status)}
          </span>
          {["PENDING", "CONFIRMED"].includes(v.status) && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void run(() =>
                  api(
                    "/properties/" + room.id + "/visits/" + v.id,
                    {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ status: "CANCELLED" }),
                    },
                    true
                  )
                )
              }
            >
              {t("Cancel visit")}
            </Button>
          )}
        </div>
      ))}
      {notice && (
        <p role="status" className="text-sm text-primary">
          {t(notice)}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(error)}
        </p>
      )}
    </section>
  )
}
