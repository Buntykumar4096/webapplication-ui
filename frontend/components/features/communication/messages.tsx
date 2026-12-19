"use client"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { useLoadingProgress } from "@/components/shared/loading-progress"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useCommunication } from "@/components/shared/communication-provider"
import { RoomImage } from "@/components/shared/room-image"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect } from "@/components/ui/native-select"
import { comm } from "@/lib/communications"
import { formatRent } from "@/lib/format"
type Conversation = {
  id: number
  roomId: number
  roomTitle: string
  participantName: string
  participantId: number
  imageId: number | null
  latestMessage: string | null
  latestAt: string | null
  unreadCount: number
  muted: boolean
  blocked: boolean
  archived: boolean
}
type Message = {
  id: number
  senderId: number
  clientId: string
  body: string
  offerId: number | null
  createdAt: string
  expiresAt: string
  deliveredAt: string | null
  seenAt: string | null
}
export type Offer = {
  id: number
  conversationId: number
  roomId: number
  roomTitle: string
  proposerId: number
  parentId: number | null
  amountPaise: number
  moveIn: string
  stayMonths: number
  remarks: string
  status: string
  version: number
  validUntil: string
}
type Thread = {
  ownerId: number
  roomId: number
  roomTitle: string
  participantId: number
  negotiable: boolean
  online: boolean
  settings: { archived: boolean; muted: boolean; blocked: boolean }
  items: Message[]
  offers: Offer[]
}
export function Messages() {
  const { user, loading } = useCurrentUser(),
    connection = useCommunication(),
    params = useSearchParams(),
    active = Number(params.get("conversation")) || 0
  const [inboxLoading, setInboxLoading] = useState(true)
  const [inbox, setInbox] = useState<Conversation[]>([]),
    [thread, setThread] = useState<Thread | null>(null),
    [search, setSearch] = useState(""),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [page, setPage] = useState(0),
    [revision, setRevision] = useState(0),
    [text, setText] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [older, setOlder] = useState(false),
    [typing, setTyping] = useState(false),
    [failed, setFailed] = useState<{ body: string; clientId: string } | null>(
      null
    )
  const typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
      undefined
    ),
    bottom = useRef<HTMLDivElement>(null)
  useLoadingProgress(
    loading || (!!user && (inboxLoading || (!!active && !thread && !error))),
    "Loading messages…"
  )
  const { subscribe, view } = connection
  const userId = user?.id
  const requestedRoom = Number(params.get("room"))
  const room =
    Number.isSafeInteger(requestedRoom) && requestedRoom > 0
      ? String(requestedRoom)
      : ""
  const refresh = () => setRevision((v) => v + 1)
  useEffect(
    () =>
      subscribe((event) => {
        if (event.type === "changed") refresh()
        if (event.type === "presence" && event.conversationId === active)
          setThread((old) => (old ? { ...old, online: !!event.online } : old))
        if (event.type === "typing" && event.conversationId === active) {
          setTyping(true)
          clearTimeout(typingTimer.current)
          typingTimer.current = setTimeout(() => setTyping(false), 3000)
        }
      }),
    [subscribe, active]
  )
  useEffect(() => {
    queueMicrotask(() => {
      setThread(null)
      setText("")
      setFailed(null)
      setError("")
    })
  }, [active, userId, params])
  useEffect(() => {
    view(active)
    return () => view(0)
  }, [active, view])
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    const p = new URLSearchParams({
      search: query,
      unread: String(filter === "unread"),
      archived: String(filter === "archived"),
      page: String(page),
    })
    if (room) p.set("room", room)
    comm<Conversation[]>("/conversations?" + p)
      .then((data) => {
        if (!cancelled) setInbox(data)
      })
      .catch((e) => {
        if (!cancelled) setError(e.message)
      })
      .finally(() => {
        if (!cancelled) setInboxLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [userId, query, filter, room, page, revision])
  useEffect(() => {
    if (!userId || !active) return
    let cancelled = false
    comm<Thread>("/conversations/" + active + "/messages")
      .then((data) => {
        if (cancelled) return
        setThread(data)
        setOlder(data.items.length === 30)
        if (document.visibilityState === "visible" && data.items.length)
          void comm("/conversations/" + active + "/read", {
            through: data.items[data.items.length - 1].id,
          }).catch(() => {})
        setTimeout(
          () => bottom.current?.scrollIntoView({ block: "nearest" }),
          100
        )
      })
      .catch((e) => {
        if (!cancelled) {
          setThread(null)
          setError(e.message)
        }
      })
    return () => {
      cancelled = true
    }
  }, [active, userId, revision])
  useEffect(() => {
    if (!thread) return
    const deadlines = [
      ...thread.items.map((m) => Date.parse(m.expiresAt)),
      ...thread.offers
        .filter((o) => o.status === "PENDING")
        .map((o) => Date.parse(o.validUntil)),
    ].filter((n) => Number.isFinite(n) && n > Date.now())
    if (!deadlines.length) return
    const timer = setTimeout(
      () => setRevision((v) => v + 1),
      Math.min(86400000, Math.max(50, Math.min(...deadlines) - Date.now() + 50))
    )
    return () => clearTimeout(timer)
  }, [thread])
  useEffect(() => {
    const visible = () => {
      if (document.visibilityState === "visible") refresh()
    }
    document.addEventListener("visibilitychange", visible)
    return () => document.removeEventListener("visibilitychange", visible)
  }, [])
  async function run(action: () => Promise<unknown>) {
    setError("")
    setBusy(true)
    try {
      await action()
      refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed")
    } finally {
      setBusy(false)
    }
  }
  async function send(event?: FormEvent) {
    event?.preventDefault()
    if (!active || busy) return
    const message = failed || {
      body: text.trim(),
      clientId: crypto.randomUUID(),
    }
    if (!message.body) return
    setBusy(true)
    setError("")
    try {
      await comm("/conversations/" + active + "/messages", message)
      setText("")
      setFailed(null)
      refresh()
    } catch (e) {
      setFailed(message)
      setError(e instanceof Error ? e.message : "Message failed")
    } finally {
      setBusy(false)
    }
  }
  async function settings(key: "archived" | "muted" | "blocked") {
    if (!thread) return
    await run(() =>
      comm("/conversations/" + active + "/settings", {
        ...thread.settings,
        [key]: !thread.settings[key],
      })
    )
  }
  async function history() {
    if (!thread?.items.length) return
    setBusy(true)
    setError("")
    try {
      const data = await comm<Thread>(
        "/conversations/" + active + "/messages?before=" + thread.items[0].id
      )
      setThread((old) =>
        old
          ? {
              ...old,
              items: [...data.items, ...old.items],
              offers: [
                ...old.offers,
                ...data.offers.filter(
                  (o) => !old.offers.some((x) => x.id === o.id)
                ),
              ],
            }
          : old
      )
      setOlder(data.items.length === 30)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load history")
    } finally {
      setBusy(false)
    }
  }
  if (loading) return <p className="p-6">Loading messages…</p>
  if (!user)
    return (
      <>
        <WorkspaceHeader />
        <main className="p-6">
          <Link href="/account" className="underline">
            Log in to view your messages
          </Link>
        </main>
      </>
    )
  const current = inbox.find((c) => c.id === active)
  return (
    <>
      <WorkspaceHeader />
      <main className="mx-auto max-w-7xl space-y-4 p-3 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Messages / संदेश</h1>
          <p role="status">
            {connection.connected ? "Connected" : "Reconnecting…"}
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          Messages are automatically deleted after 30 days. / इतिहास 30 दिनों बाद
          हट जाता है।
        </p>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="grid gap-4 md:grid-cols-[320px_1fr]">
          <aside
            className={
              "space-y-3 rounded-xl border p-3 " +
              (active ? "hidden md:block" : "")
            }
          >
            {room && (
              <p className="text-sm font-semibold">
                Messages for this listing{" "}
                <Link href="/messages" className="ml-2 underline">
                  All messages
                </Link>
              </p>
            )}
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                setQuery(search)
                setPage(0)
              }}
            >
              <Input
                aria-label="Search conversations"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                maxLength={100}
                placeholder="Name or room"
              />
              <Button type="submit">Search</Button>
            </form>
            <div className="flex gap-2">
              <NativeSelect
                aria-label="Inbox filter"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value)
                  setPage(0)
                }}
              >
                <option value="all">All</option>
                <option value="unread">Unread</option>
                <option value="archived">Archived</option>
              </NativeSelect>
            </div>
            {inbox.map((c) => (
              <Link
                key={c.id}
                href={"/messages?conversation=" + c.id}
                className={
                  "block rounded-lg border p-3 " +
                  (c.id === active ? "bg-muted" : "")
                }
              >
                {c.imageId && (
                  <RoomImage
                    className="mb-2 h-16 w-24 rounded"
                    src={"/api/v1/properties/images/" + c.imageId}
                    alt={c.roomTitle}
                  />
                )}
                <strong>{c.participantName}</strong>
                <p className="truncate text-sm">{c.roomTitle}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {c.latestMessage || "Start a conversation"}
                </p>
                <p className="text-xs">
                  {c.latestAt && new Date(c.latestAt).toLocaleString()}{" "}
                  {c.unreadCount > 0 && <strong>{c.unreadCount} unread</strong>}
                </p>
              </Link>
            ))}
            {inbox.length === 0 && (
              <p>No conversations yet. Open a room ad to message its owner.</p>
            )}
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={page === 0}
                onClick={() => setPage((v) => v - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                disabled={inbox.length < 30}
                onClick={() => setPage((v) => v + 1)}
              >
                Next
              </Button>
            </div>
          </aside>
          <section
            className={
              "min-w-0 rounded-xl border p-3 sm:p-5 " +
              (!active ? "hidden md:block" : "")
            }
          >
            {active > 0 && (
              <Button asChild variant="ghost" className="mb-3 md:hidden">
                <Link href={"/messages" + (room ? "?room=" + room : "")}>
                  <ArrowLeft className="size-4" />
                  All messages
                </Link>
              </Button>
            )}
            {thread && active ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-bold">
                      {current?.participantName || "Conversation"}
                    </h2>
                    <Link
                      className="underline"
                      href={"/rooms/" + thread.roomId}
                    >
                      {thread.roomTitle}
                    </Link>
                    <p className="text-xs">
                      {typing
                        ? "Typing…"
                        : thread.online
                          ? "Online"
                          : "Offline"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["archived", "muted", "blocked"] as const).map((key) => (
                      <Button
                        key={key}
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => void settings(key)}
                      >
                        {thread.settings[key] ? "Undo " : ""}
                        {key === "archived"
                          ? "Archive"
                          : key === "muted"
                            ? "Mute"
                            : "Block"}
                      </Button>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => {
                        const reason = window.prompt(
                          "Explain the complaint (10–1000 characters). Administrators will review it."
                        )
                        if (reason)
                          void run(() =>
                            comm("/conversations/" + active + "/report", {
                              reason,
                            })
                          )
                      }}
                    >
                      Report
                    </Button>
                  </div>
                </div>
                <div
                  className="my-4 max-h-[55dvh] min-h-48 space-y-3 overflow-y-auto rounded-lg bg-muted/40 p-3"
                  aria-label="Conversation messages"
                >
                  {older && (
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => void history()}
                    >
                      Load older messages
                    </Button>
                  )}
                  {thread.items.map((m) => {
                    const offer = thread.offers.find((o) => o.id === m.offerId)
                    return (
                      <article
                        key={m.id}
                        className={
                          "max-w-[92%] rounded-xl border bg-card p-3 break-words " +
                          (m.senderId === user.id
                            ? "ml-auto border-primary/30"
                            : "mr-auto")
                        }
                      >
                        {offer ? (
                          <div className="space-y-1 text-sm">
                            <p>
                              Previous rent discussion:{" "}
                              {formatRent(offer.amountPaise)} / month
                            </p>
                            <p className="whitespace-pre-wrap">
                              {offer.remarks}
                            </p>
                          </div>
                        ) : m.offerId ? (
                          <p>Offer history has expired.</p>
                        ) : (
                          <p className="whitespace-pre-wrap">{m.body}</p>
                        )}
                        <p className="mt-2 text-xs text-muted-foreground">
                          {new Date(m.createdAt).toLocaleString()}{" "}
                          {m.senderId === user.id &&
                            (m.seenAt
                              ? "✓✓ Seen"
                              : m.deliveredAt
                                ? "✓✓ Delivered"
                                : "✓ Sent")}
                        </p>
                      </article>
                    )
                  })}
                  <div ref={bottom} />
                </div>
                <form className="mt-4 flex items-end gap-2" onSubmit={send}>
                  <Textarea
                    aria-label="Message"
                    value={text}
                    maxLength={2000}
                    disabled={busy || thread.settings.blocked || !!failed}
                    onChange={(e) => {
                      setText(e.target.value)
                      connection.typing(active)
                    }}
                    placeholder="Write a message… Emojis welcome 🙂"
                  />
                  <Button
                    type="submit"
                    disabled={busy || (!text.trim() && !failed)}
                  >
                    {failed ? "Retry failed message" : "Send"}
                  </Button>
                </form>
                {failed && (
                  <Button variant="link" onClick={() => setFailed(null)}>
                    Discard failed attempt
                  </Button>
                )}
              </>
            ) : (
              <p>Select a conversation, or use Chat with Owner on a room.</p>
            )}
          </section>
        </div>
      </main>
    </>
  )
}
