"use client"

import { useT } from "@/components/shared/app-preferences"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { LogOut, Plus, UserRound } from "lucide-react"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { PageHeader } from "@/components/shell/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { RoomCard } from "@/components/shared/room-card"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useCurrentUser } from "@/hooks/use-current-user"
import { ownerRooms } from "@/lib/rooms/room-api"
import { logout } from "@/lib/auth/auth-api"
import { RoomDetails } from "@/components/features/discovery/room-details"
import type { Room } from "@/types"

export default function OwnerProfile() {
  const t = useT()

  const account = useCurrentUser()
  const router = useRouter()
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [loggingOut, setLoggingOut] = useState(false)
  const [selected, setSelected] = useState<Room | null>(null)
  useEffect(() => {
    if (!account.loading && !account.user && !account.error)
      router.replace("/account")
  }, [account.loading, account.user, account.error, router])
  useEffect(() => {
    if (!account.user) return
    let active = true
    ownerRooms()
      .then((values) => {
        if (active) setRooms(values)
      })
      .catch(() => {
        if (active)
          setError(
            "Your rooms could not be loaded. Please refresh and try again."
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [account.user])
  async function signOut() {
    setLoggingOut(true)
    try {
      await logout()
      router.replace("/")
    } catch {
      setError(t("Unable to log out. Please try again."))
      setLoggingOut(false)
    }
  }
  return (
    <main className="min-h-screen">
      <WorkspaceHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {account.error && <Alert>{account.error}</Alert>}
        {account.loading && (
          <p role="status" className="text-muted-foreground">
            {t("Loading profile…")}
          </p>
        )}
        {account.user && (
          <>
            <section className="flex flex-wrap items-center gap-4">
              <span className="grid size-16 place-items-center rounded-full bg-muted text-primary">
                <UserRound className="size-7" />
              </span>
              <div className="min-w-0 flex-1 basis-40">
                <p className="text-xs font-bold tracking-wide text-primary">
                  {t("YOUR ROOMKHOJO ACCOUNT")}
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight break-words sm:text-3xl">
                  {t("Hello")}, {account.user.name}.
                </h1>
                <p className="mt-1 text-sm break-all text-muted-foreground">
                  {account.user.email}
                </p>
              </div>
              <Button
                variant="outline"
                disabled={loggingOut}
                className="ml-auto"
                onClick={() => void signOut()}
              >
                <LogOut className="size-4" />
                {loggingOut ? t("Logging out…") : t("Log out")}
              </Button>
            </section>
            <section className="mt-8">
              <div className="mb-5 flex flex-wrap gap-4 text-sm font-semibold text-primary">
                <Link href="/feedback">{t("Feedback")}</Link>
              </div>
              <PageHeader
                title={t("My rooms")}
                actions={
                  <Button asChild>
                    <Link href="/list-room">
                      <Plus className="size-4" />
                      {t("Add a room")}
                    </Link>
                  </Button>
                }
              />
              {error && <Alert className="mt-5">{error}</Alert>}
              <div className="mt-6">
                {loading ? (
                  <div
                    role="status"
                    aria-label="Loading your rooms"
                    className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    {[1, 2, 3].map((value) => (
                      <Card
                        key={value}
                        className="h-80 animate-pulse bg-muted"
                      />
                    ))}
                  </div>
                ) : rooms.length ? (
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {rooms.map((room) => (
                      <RoomCard
                        key={room.id}
                        room={room}
                        owner
                        onView={() => setSelected(room)}
                      />
                    ))}
                  </div>
                ) : (
                  !error && (
                    <EmptyState
                      title="You haven’t added a room yet"
                      actions={
                        <Button asChild>
                          <Link href="/list-room">{t("List your room")}</Link>
                        </Button>
                      }
                    />
                  )
                )}
              </div>
            </section>
          </>
        )}
      </div>
      {selected && (
        <RoomDetails
          room={selected}
          user={account.user}
          saved={false}
          onSave={() => router.push("/")}
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  )
}
