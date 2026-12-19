"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { MessageCircle, IndianRupee } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"
import { comm } from "@/lib/communications"
export function ChatOwner({
  roomId,
  loggedIn,
  negotiable,
  available = true,
  intent,
}: {
  roomId: number
  loggedIn: boolean
  negotiable: boolean
  available?: boolean
  intent?: string | null
}) {
  const router = useRouter(),
    t = useT(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    resumed = useRef(false)
  const start = useCallback(
    async (offer = false, replace = false) => {
      if (!loggedIn) {
        router.push(
          "/account?returnTo=" +
            encodeURIComponent(
              "/rooms/" +
                roomId +
                "?intent=" +
                (offer ? "negotiate" : "message")
            )
        )
        return
      }
      setBusy(true)
      setError("")
      try {
        const c = await comm<{ id: number }>("/conversations", { roomId })
        const href =
          "/messages?conversation=" + c.id + (offer ? "&offer=1" : "")
        if (replace) router.replace(href)
        else router.push(href)
      } catch (e) {
        setError(e instanceof Error ? e.message : "Unable to open chat")
      } finally {
        setBusy(false)
      }
    },
    [loggedIn, roomId, router]
  )
  useEffect(() => {
    if (!loggedIn || !available || resumed.current || !intent) return
    if (intent !== "message" && intent !== "negotiate") return
    if (intent === "negotiate" && !negotiable) return
    resumed.current = true
    queueMicrotask(() => void start(intent === "negotiate", true))
  }, [loggedIn, available, intent, negotiable, start])
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button
        className="h-11 min-w-0 gap-1.5 px-2 text-sm"
        variant="outline"
        disabled={busy || !available}
        aria-label={t("Message owner")}
        onClick={() => void start()}
      >
        <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
        {t("Message")}
      </Button>
      {negotiable ? (
        <Button
          className="h-11 min-w-0 gap-1.5 px-2 text-sm"
          disabled={busy || !available}
          aria-label={t("Negotiate rent")}
          onClick={() => void start(true)}
        >
          <IndianRupee className="size-4 shrink-0" aria-hidden="true" />
          {t("Negotiate")}
        </Button>
      ) : (
        <span className="flex min-h-11 items-center justify-center rounded-md border border-border bg-muted px-2 text-center text-sm font-semibold text-muted-foreground">
          {t("Fixed rent")}
        </span>
      )}
      {error && (
        <p role="alert" className="col-span-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
