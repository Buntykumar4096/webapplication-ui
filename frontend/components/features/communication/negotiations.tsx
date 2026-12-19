"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { NativeSelect } from "@/components/ui/native-select"
import { Button } from "@/components/ui/button"
import { comm } from "@/lib/communications"
import { formatRent } from "@/lib/format"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useCommunication } from "@/components/shared/communication-provider"
import type { Offer } from "./messages"
export function Negotiations() {
  const { user } = useCurrentUser(),
    socket = useCommunication(),
    [items, setItems] = useState<Offer[]>([]),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(0),
    [revision, setRevision] = useState(0),
    [error, setError] = useState("")
  const userId = user?.id
  const params = useSearchParams(),
    requestedRoom = Number(params.get("room")),
    room =
      Number.isSafeInteger(requestedRoom) && requestedRoom > 0
        ? String(requestedRoom)
        : ""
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
    comm<Offer[]>(
      "/offers?" +
        new URLSearchParams({
          status,
          page: String(page),
          ...(room ? { room } : {}),
        })
    )
      .then((v) => {
        if (live) setItems(v)
      })
      .catch((e) => {
        if (live) setError(e.message)
      })
    return () => {
      live = false
    }
  }, [userId, status, room, page, revision])
  useEffect(() => {
    const due = items
      .filter((o) => o.status === "PENDING")
      .map((o) => Date.parse(o.validUntil))
      .filter((n) => Number.isFinite(n) && n > Date.now())
    if (!due.length) return
    const t = setTimeout(
      () => setRevision((v) => v + 1),
      Math.min(86400000, Math.max(50, Math.min(...due) - Date.now() + 50))
    )
    return () => clearTimeout(t)
  }, [items])
  return (
    <>
      <WorkspaceHeader />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-2xl font-bold">
          Rent negotiations / किराये की बातचीत
        </h1>
        {!user && <Link href="/account">Log in to see your offers</Link>}
        {error && <p role="alert">{error}</p>}
        {room && (
          <Link href="/negotiations" className="underline">
            All negotiations
          </Link>
        )}
        <div className="flex gap-3">
          <NativeSelect
            aria-label="Offer status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(0)
            }}
          >
            {[
              "",
              "PENDING",
              "COUNTERED",
              "ACCEPTED",
              "REJECTED",
              "WITHDRAWN",
              "EXPIRED",
            ].map((s) => (
              <option key={s} value={s}>
                {s || "All statuses"}
              </option>
            ))}
          </NativeSelect>
        </div>
        {items.length === 0 && (
          <p className="rounded-xl border p-4 text-muted-foreground">
            No offers yet. Use the Negotiate button on a room ad to make an
            offer.
          </p>
        )}
        {items.map((o) => (
          <article key={o.id} className="space-y-2 rounded-xl border p-4">
            <h2 className="font-bold">
              <Link href={"/rooms/" + o.roomId} className="hover:underline">
                {o.roomTitle}
              </Link>{" "}
              · {formatRent(o.amountPaise)}
            </h2>
            <p>
              {o.moveIn} · {o.stayMonths} months · {o.status}
            </p>
            <p>{o.remarks}</p>
            <Link
              className="underline"
              href={"/messages?conversation=" + o.conversationId}
            >
              View history / Respond
            </Link>
          </article>
        ))}
        <p>
          Offers expire after 7 days. History is automatically deleted after 30
          days. An accepted offer does not reserve a room or change its listing
          price.
        </p>
        <div className="flex gap-2">
          <Button disabled={!page} onClick={() => setPage((v) => v - 1)}>
            Previous
          </Button>
          <Button
            disabled={items.length < 30}
            onClick={() => setPage((v) => v + 1)}
          >
            Next
          </Button>
        </div>
      </main>
    </>
  )
}
