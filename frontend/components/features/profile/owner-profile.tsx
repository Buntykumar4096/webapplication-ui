"use client"

import { usePreferences, useT } from "@/components/shared/app-preferences"

import { useLoadingProgress } from "@/components/shared/loading-progress"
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
import { ownerRooms, setRoomAvailable, deleteRoom } from "@/lib/rooms/room-api"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { logout } from "@/lib/auth/auth-api"
import { GeneratePosterButton } from "@/components/features/posters/generate-poster"
import { AccountSecurity } from "@/components/features/auth/account-security"
import type { Room } from "@/types"

export default function OwnerProfile() {
  const t = useT()
  const { notify } = usePreferences()

  const account = useCurrentUser()
  const router = useRouter()
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [loggingOut, setLoggingOut] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Room | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [notice, setNotice] = useState("")
  useLoadingProgress(
    account.loading || (!!account.user && loading) || loggingOut,
    "Loading your rooms…"
  )
  async function changeAvailability(room: Room) {
    setBusyId(room.id)
    setError("")
    setNotice("")
    try {
      const available = room.status === "BOOKED"
      await setRoomAvailable(room.id, available)
      setRooms((previous) =>
        previous.map((value) =>
          value.id === room.id
            ? { ...value, status: available ? "PUBLISHED" : "BOOKED" }
            : value
        )
      )
      setNotice(
        available
          ? "Room is available again."
          : "Room marked booked. It is hidden from search."
      )
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Unable to update room."
      )
    } finally {
      setBusyId(null)
    }
  }
  async function confirmDelete() {
    if (!pendingDelete) return
    const id = pendingDelete.id
    setBusyId(id)
    setError("")
    setNotice("")
    try {
      await deleteRoom(id)
      setRooms((previous) => previous.filter((room) => room.id !== id))
      setPendingDelete(null)
      setNotice("Room removed from your listings.")
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Unable to update room."
      )
    } finally {
      setBusyId(null)
    }
  }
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
      notify(t("Signed out successfully."))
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
                <Link href="/feedback">{t("My feedback & complaints")}</Link>
              </div>
              <AccountSecurity />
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
              {notice && (
                <p role="status" className="mt-5 text-success">
                  {t(notice)}
                </p>
              )}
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
                      <div key={room.id} className="min-w-0">
                        {room.moderationStatus &&
                          room.moderationStatus !== "APPROVED" && (
                            <div className="mb-2 rounded-lg border border-border bg-muted p-3 text-sm">
                              <strong>
                                {room.moderationStatus.replaceAll("_", " ")}
                              </strong>
                              <p>
                                {room.moderationReason ||
                                  "This listing is not public. Check its status or contact support."}
                              </p>
                            </div>
                          )}
                        <RoomCard
                          room={room}
                          owner
                          actions={
                            <Button
                              asChild
                              variant="outline"
                              className="w-full"
                            >
                              <Link href={"/messages?room=" + room.id}>
                                {t("Messages")}
                              </Link>
                            </Button>
                          }
                        />
                        <div className="mt-3 grid gap-2 rounded-lg border border-border bg-card p-3">
                          <Button asChild variant="outline">
                            <Link href={`/edit-room/${room.id}`}>
                              {t("Edit room")}
                            </Link>
                          </Button>
                          <GeneratePosterButton roomId={room.id} />
                          <p className="text-sm font-semibold text-primary">
                            {t(
                              room.status === "BOOKED"
                                ? "Booked / Unavailable"
                                : "Available"
                            )}
                          </p>
                          <Button
                            variant="outline"
                            disabled={busyId !== null}
                            onClick={() => void changeAvailability(room)}
                          >
                            {t(
                              busyId === room.id
                                ? "Please wait…"
                                : room.status === "BOOKED"
                                  ? "Available again"
                                  : "Mark booked / unavailable"
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            className="text-destructive"
                            disabled={busyId !== null}
                            onClick={() => setPendingDelete(room)}
                          >
                            {t("Delete room")}
                          </Button>
                        </div>
                      </div>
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
      {pendingDelete && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && busyId === null) setPendingDelete(null)
          }}
        >
          <DialogContent className="p-6">
            <DialogTitle>{t("Delete room?")}</DialogTitle>
            <DialogDescription className="mt-3">
              {pendingDelete.title} —{" "}
              {t(
                "This room will be removed from your listings and search. This cannot be undone."
              )}
            </DialogDescription>
            {error && <Alert className="mt-4">{error}</Alert>}
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                variant="outline"
                disabled={busyId !== null}
                onClick={() => setPendingDelete(null)}
              >
                {t("Cancel")}
              </Button>
              <Button
                className="bg-destructive text-card"
                disabled={busyId !== null}
                onClick={() => void confirmDelete()}
              >
                {t(busyId !== null ? "Please wait…" : "Delete room")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </main>
  )
}
