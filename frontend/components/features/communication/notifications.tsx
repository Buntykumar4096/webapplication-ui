"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { useCommunication } from "@/components/shared/communication-provider"
import { useCurrentUser } from "@/hooks/use-current-user"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { comm } from "@/lib/communications"
import { enablePush, disablePush, pushOnDevice } from "@/lib/pwa"
type Notice = {
  id: number
  conversationId: number
  kind: string
  title: string
  unreadCount: number
  readAt: string | null
  createdAt: string
  expiresAt: string
}
type Preferences = {
  messages: boolean
  offers: boolean
  pushEnabled: boolean
  previews: boolean
}
export function Notifications() {
  const { user, loading } = useCurrentUser(),
    socket = useCommunication(),
    [items, setItems] = useState<Notice[]>([]),
    [deviceEnabled, setDeviceEnabled] = useState(false),
    [prefs, setPrefs] = useState<Preferences | null>(null),
    [revision, setRevision] = useState(0),
    [page, setPage] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false)
  const userId = user?.id
  const { subscribe } = socket
  useEffect(
    () =>
      subscribe((e) => {
        if (e.type === "changed") setRevision((v) => v + 1)
      }),
    [subscribe]
  )
  useEffect(() => {
    if (!userId) return
    let live = true
    Promise.all([
      comm<Notice[]>("/notifications?page=" + page),
      comm<Preferences>("/preferences"),
      pushOnDevice(),
    ])
      .then(([n, p, enabled]) => {
        if (live) {
          setItems(n)
          setPrefs(p)
          setDeviceEnabled(enabled)
        }
      })
      .catch((e) => {
        if (live) setError(e.message)
      })
    return () => {
      live = false
    }
  }, [userId, revision, page])
  useEffect(() => {
    const due = items
      .map((n) => Date.parse(n.expiresAt))
      .filter((n) => Number.isFinite(n) && n > Date.now())
    if (!due.length) return
    const t = setTimeout(
      () => setRevision((v) => v + 1),
      Math.min(86400000, Math.max(50, Math.min(...due) - Date.now() + 50))
    )
    return () => clearTimeout(t)
  }, [items])
  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError("")
    try {
      await action()
      setRevision((v) => v + 1)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed")
    } finally {
      setBusy(false)
    }
  }
  if (loading) return <p>Loading…</p>
  return (
    <>
      <WorkspaceHeader />
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <h1 className="text-2xl font-bold">Notifications / सूचनाएं</h1>
        {!user ? (
          <Link href="/account">Log in to see notifications</Link>
        ) : (
          <>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <p className="text-sm">
              Read notifications disappear after 24 hours; all communication
              history expires after 30 days.
            </p>
            <Button
              disabled={busy}
              onClick={() =>
                void run(() => comm("/notifications/read-all", {}))
              }
            >
              Mark all as read
            </Button>
            {items.map((n) => (
              <article key={n.id} className="space-y-2 rounded-xl border p-4">
                <Link
                  className="font-semibold underline"
                  href={"/messages?conversation=" + n.conversationId}
                  onClick={() =>
                    void comm("/notifications/" + n.id + "/read", {}).catch(
                      () => {}
                    )
                  }
                >
                  {n.title}
                  {!n.readAt && " · " + n.unreadCount + " unread"}
                </Link>
                <p className="text-xs">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void run(() =>
                        comm("/notifications/" + n.id + "/read", {})
                      )
                    }
                  >
                    Mark read
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void run(() =>
                        comm("/notifications/" + n.id, undefined, "DELETE")
                      )
                    }
                  >
                    Delete
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        const t = await comm<{
                          settings: {
                            archived: boolean
                            muted: boolean
                            blocked: boolean
                          }
                        }>("/conversations/" + n.conversationId + "/messages")
                        await comm(
                          "/conversations/" + n.conversationId + "/settings",
                          { ...t.settings, muted: true }
                        )
                      })
                    }
                  >
                    Mute conversation
                  </Button>
                </div>
              </article>
            ))}
            {items.length === 0 && <p>No notifications.</p>}
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={!page}
                onClick={() => setPage((v) => v - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                disabled={items.length < 30}
                onClick={() => setPage((v) => v + 1)}
              >
                Next
              </Button>
            </div>
            {prefs && (
              <section className="space-y-4 rounded-xl border p-4">
                <h2 className="text-lg font-bold">Notification preferences</h2>
                {(
                  ["messages", "offers", "previews", "pushEnabled"] as const
                ).map((key) => (
                  <Label key={key} className="flex gap-3">
                    <Input
                      className="size-5"
                      type="checkbox"
                      checked={prefs[key]}
                      disabled={busy}
                      onChange={(e) =>
                        void run(() =>
                          comm("/preferences", {
                            ...prefs,
                            [key]: e.target.checked,
                          })
                        )
                      }
                    />
                    {key === "previews"
                      ? "Show notification previews (off by default)"
                      : key === "pushEnabled"
                        ? "Allow push on enabled devices"
                        : key === "offers"
                          ? "Rent offer alerts"
                          : "Message alerts"}
                  </Label>
                ))}
                <Button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      if (deviceEnabled) {
                        await disablePush()
                        setDeviceEnabled(false)
                      } else {
                        await enablePush()
                        await comm("/preferences", {
                          ...prefs,
                          pushEnabled: true,
                        })
                      }
                    })
                  }
                >
                  {deviceEnabled
                    ? "Disable push on this device"
                    : "Enable notifications on this device"}
                </Button>
                <p className="text-sm">
                  Permission is requested only when you enable it. iPhone/iPad:
                  install the app on the Home Screen first. In-app alerts work
                  without push.
                </p>
              </section>
            )}
          </>
        )}
      </main>
    </>
  )
}
