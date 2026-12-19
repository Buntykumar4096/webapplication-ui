"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { comm } from "@/lib/communications"
export function ChatOwner({
  roomId,
  loggedIn,
  negotiable,
}: {
  roomId: number
  loggedIn: boolean
  negotiable: boolean
}) {
  const router = useRouter(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false)
  async function start(offer = false) {
    if (!loggedIn) {
      router.push("/account")
      return
    }
    setBusy(true)
    setError("")
    try {
      const c = await comm<{ id: number }>("/conversations", { roomId })
      router.push("/messages?conversation=" + c.id + (offer ? "&offer=1" : ""))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to open chat")
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="grid gap-3">
      <Button disabled={busy} onClick={() => void start()}>
        Chat with Owner / मालिक से बात करें
      </Button>
      {negotiable && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void start(true)}
        >
          Make an Offer / किराये का प्रस्ताव
        </Button>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
