"use client"

import { useLoadingProgress } from "@/components/shared/loading-progress"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { api, ApiError } from "@/lib/api"
import { setSaved } from "@/lib/rooms/room-api"
import { useCurrentUser } from "@/hooks/use-current-user"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { RoomDetails } from "@/components/features/discovery/room-details"
import { useT } from "@/components/shared/app-preferences"
import { Button } from "@/components/ui/button"
import { Alert } from "@/components/ui/alert"
import type { Room } from "@/types"

function recordQrVisit(id: number) {
  if (
    navigator.doNotTrack === "1" ||
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl
  )
    return
  const key = `kamrawala-qr:${id}:${new Date().toISOString().slice(0, 10)}`
  try {
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, "1")
  } catch {
    /* Session storage may be disabled; no persistent identifier is required. */
  }
  void api(`/properties/${id}/qr-visit`, { method: "POST" }).catch(() => {
    try {
      sessionStorage.removeItem(key)
    } catch {}
  })
}

export function PublicRoom({ id }: { id: number }) {
  const t = useT(),
    router = useRouter(),
    params = useSearchParams(),
    account = useCurrentUser()
  const userId = account.user?.id
  const [room, setRoom] = useState<Room | null>(null)
  const [loading, setLoading] = useState(true)
  const [unavailable, setUnavailable] = useState(false)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [saved, setSavedState] = useState(false)
  const recorded = useRef<number | null>(null)
  useLoadingProgress(
    account.loading || (!!account.user && loading),
    "Loading room details…"
  )
  useEffect(() => {
    if (account.loading || !userId) return
    const controller = new AbortController()
    async function load() {
      try {
        const latest: Room = await (
          await api(`/properties/${id}`, { signal: controller.signal }, true)
        ).json()
        if (!controller.signal.aborted) {
          setRoom(latest)
          setUnavailable(false)
          setError("")
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          setRoom(null)
          if (failure instanceof ApiError && failure.status === 404)
            setUnavailable(true)
          else setError("Unable to load this room. Please try again.")
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    // Returning from another tab refreshes availability and price, without keeping a stale listing.
    const refresh = () => {
      if (document.visibilityState === "visible") void load()
    }
    document.addEventListener("visibilitychange", refresh)
    return () => {
      controller.abort()
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [id, attempt, account.loading, userId])
  useEffect(() => {
    if (
      room?.id === id &&
      params.get("via") === "qr" &&
      recorded.current !== id
    ) {
      recorded.current = id
      recordQrVisit(id)
    }
  }, [room, id, params])
  async function save() {
    if (!account.user) {
      router.push("/account")
      return
    }
    try {
      await setSaved(id, !saved)
      setSavedState(!saved)
    } catch {
      setError("Unable to update saved rooms. Please try again.")
    }
  }
  return (
    <main className="min-h-screen">
      <WorkspaceHeader />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {(account.loading || (account.user && loading)) && (
          <p role="status">{t("Loading room details…")}</p>
        )}
        {!account.loading && !account.user && (
          <section className="mx-auto max-w-xl rounded-xl border border-border bg-card p-7 text-center">
            <h1 className="text-2xl font-bold">
              {t("Log in to view room details")}
            </h1>
            <p className="mt-3 text-muted-foreground">
              {t(
                "Sign in to see all photos, the owner note and room location."
              )}
            </p>
            <Button asChild className="mt-5">
              <Link
                href={
                  "/account?returnTo=" +
                  encodeURIComponent(
                    "/rooms/" +
                      id +
                      (params.get("via") === "qr"
                        ? "?via=qr"
                        : params.get("intent") === "negotiate"
                          ? "?intent=negotiate"
                          : params.get("intent") === "message"
                            ? "?intent=message"
                            : "")
                  )
                }
              >
                {t("Log in / Sign up")}
              </Link>
            </Button>
          </section>
        )}
        {error && <Alert>{t(error)}</Alert>}
        {error && (
          <Button
            className="mt-4"
            variant="outline"
            onClick={() => setAttempt((value) => value + 1)}
          >
            {t("Try again")}
          </Button>
        )}
        {unavailable && (
          <section className="mx-auto max-w-xl rounded-xl border border-border bg-card p-7 text-center">
            <h1 className="text-2xl font-bold">
              {t("This room is not publicly available.")}
            </h1>
            <p className="mt-3 text-muted-foreground">
              {t(
                "The listing may be under review, unpublished or removed by its owner."
              )}
            </p>
            <Button asChild className="mt-5">
              <Link href="/">{t("Find nearby rooms")}</Link>
            </Button>
          </section>
        )}
        {account.user && room?.id === id && (
          <RoomDetails
            room={room}
            user={account.user}
            saved={saved}
            onSave={() => void save()}
            intent={params.get("intent")}
          />
        )}
      </div>
    </main>
  )
}
