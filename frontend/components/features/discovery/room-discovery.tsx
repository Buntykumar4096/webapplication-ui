"use client"

import { CommunicationLinks } from "@/components/shared/communication-links"
import { useT } from "@/components/shared/app-preferences"

import { useLoadingProgress } from "@/components/shared/loading-progress"
import Link from "next/link"
import { useState } from "react"
import {
  ArrowRight,
  Heart,
  Home,
  LogOut,
  MapPin,
  Search,
  UserRound,
} from "lucide-react"
import { Brand } from "@/components/shell/brand"
import { UserAvatar } from "@/components/shared/user-avatar"
import { PageHeader } from "@/components/shell/page-header"
import { RoomCard } from "@/components/shared/room-card"
import { EmptyState } from "@/components/shared/empty-state"
import { RoomImage } from "@/components/shared/room-image"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { SelectField } from "@/components/ui/select-field"
import { ChatOwner } from "@/components/features/communication/chat-owner"
import { useRoomDiscovery } from "@/hooks/use-room-discovery"
import { radiusOptions, roomTypes } from "@/config/room-options"
import { logout } from "@/lib/auth/auth-api"
import {
  PreferenceControls,
  usePreferences,
} from "@/components/shared/app-preferences"

export default function RoomDiscovery() {
  const t = useT()

  const discovery = useRoomDiscovery()
  const { notify } = usePreferences()
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState("")
  useLoadingProgress(
    discovery.loading ||
      discovery.locating ||
      discovery.addressLoading ||
      loggingOut,
    "Finding rooms…"
  )
  async function signOut() {
    setLoggingOut(true)
    setLogoutError("")
    try {
      await logout()
      discovery.clearAccount()
      notify(t("Signed out successfully."))
      setLoggingOut(false)
    } catch {
      setLogoutError(t("Unable to log out. Please try again."))
      setLoggingOut(false)
    }
  }
  return (
    <main
      className="min-h-screen bg-card pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-0"
      id="top"
    >
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <div className="flex w-full items-center justify-between gap-2 lg:w-auto lg:gap-5">
            <Brand />
            <PreferenceControls />
          </div>
          <nav
            aria-label="Main navigation"
            className="flex w-full flex-nowrap items-center gap-1 lg:w-auto lg:gap-3"
          >
            <Button
              variant="ghost"
              className="hidden sm:inline-flex"
              onClick={discovery.favourites}
            >
              <Heart className="size-4" /> {t("Saved")}{" "}
              {discovery.saved.length ? `(${discovery.saved.length})` : ""}
            </Button>
            <Button asChild className="mr-auto shrink-0">
              <Link href="/list-room">
                {t("List your room")}
                <ArrowRight className="hidden size-4 sm:block" />
              </Link>
            </Button>
            {!discovery.user && (
              <Link
                href="/account"
                className="ml-auto inline-flex min-h-11 items-center gap-2 text-sm font-semibold"
              >
                {!discovery.user && (
                  <UserRound className="size-4" aria-hidden="true" />
                )}
                {t("Log in / Sign up")}
              </Link>
            )}
            {discovery.user && (
              <>
                <CommunicationLinks />
                <UserAvatar user={discovery.user} />
              </>
            )}
          </nav>
        </div>
      </header>
      {discovery.user && (
        <div
          role="status"
          className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 pt-4 text-sm text-primary sm:px-6"
        >
          <span className="size-2 rounded-full bg-success" />
          <strong>{t("Signed in")}</strong>
          <span className="min-w-0 break-all">· {discovery.user.name}</span>
        </div>
      )}
      {logoutError && (
        <Alert className="mx-auto mt-4 max-w-7xl">{logoutError}</Alert>
      )}
      <section className="hidden bg-hero sm:block">
        <div className="mx-auto grid max-w-7xl md:grid-cols-2">
          <div className="px-4 py-8 sm:px-6 md:py-14">
            <p className="mb-5 text-xs font-bold tracking-wider text-primary">
              {t("FIND A PLACE THAT FEELS LIKE HOME")}
            </p>
            <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl lg:text-5xl">
              {t("Find a room that")}
              <br />
              <span className="text-primary/70">
                {t("feels right for you.")}
              </span>
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground">
              {t("Explore affordable rooms, PGs and flats for your next move.")}
            </p>
          </div>
          <RoomImage
            src="https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85"
            alt="A welcoming furnished room"
            className="h-44 md:h-full"
            priority
          />
        </div>
      </section>
      <div className="relative mx-auto mt-4 max-w-7xl px-3 sm:-mt-5 sm:px-6">
        <Card className="p-5 sm:p-6">
          <form onSubmit={discovery.search}>
            <div className="mb-5 flex items-center gap-3">
              <Search className="size-5 text-primary" />
              <div>
                <h2 className="text-lg font-bold">
                  {t("Find your next room")}
                </h2>
              </div>
            </div>
            <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto]">
              <Field id="search-location" label={t("City or locality")}>
                <div className="relative">
                  <MapPin className="absolute top-4 left-3 size-4 text-primary/60" />
                  <Input
                    id="search-location"
                    className="h-12 pl-9 text-base"
                    placeholder={t("City, locality, landmark or state")}
                    value={discovery.form.location}
                    onChange={(event) =>
                      discovery.changeLocation(event.target.value)
                    }
                  />
                </div>
              </Field>
              <Field id="search-budget" label={t("Monthly budget")}>
                <Input
                  id="search-budget"
                  className="h-12 text-base"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  list="budget-options"
                  placeholder={t("Any budget")}
                  value={discovery.form.budget}
                  onChange={(event) =>
                    discovery.setForm({
                      ...discovery.form,
                      budget: event.target.value,
                    })
                  }
                />
                <datalist id="budget-options">
                  <option value="5000" />
                  <option value="8000" />
                  <option value="12000" />
                </datalist>
              </Field>
              <Field id="search-type" label={t("Room type")}>
                <SelectField
                  id="search-type"
                  value={discovery.form.type}
                  placeholder={t("Any room type")}
                  onValueChange={(value) =>
                    discovery.setForm({
                      ...discovery.form,
                      type: value === "all" ? "" : value,
                    })
                  }
                  options={[
                    { value: "all", label: t("Any room type") },
                    ...roomTypes.map((type) => ({ value: type, label: type })),
                  ]}
                />
              </Field>
              <Button type="submit" size="lg">
                <Search className="size-4" />
                {t("Search rooms")}
              </Button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                disabled={discovery.locating}
                onClick={() => discovery.nearbySearch()}
              >
                <MapPin className="size-4" />
                {discovery.locating
                  ? t("Getting location…")
                  : t("Search near me")}
              </Button>
              <Field
                id="search-radius"
                label={t("Within")}
                className="flex items-center gap-2"
              >
                <SelectField
                  id="search-radius"
                  value={discovery.radius}
                  onValueChange={discovery.changeRadius}
                  placeholder={t("Radius")}
                  options={radiusOptions}
                  className="h-10 w-48"
                />
              </Field>
            </div>
          </form>
        </Card>
      </div>
      <section
        id="rooms"
        className="mx-auto max-w-7xl scroll-mt-6 px-4 py-12 sm:px-6"
      >
        <PageHeader
          title={
            discovery.showSaved ? t("Your saved rooms") : t("Available rooms")
          }
        />
        {!discovery.showSaved && !discovery.hasLocation && (
          <p
            role="status"
            className="mt-4 rounded-lg bg-muted p-4 text-primary"
          >
            {t("Choose a city/locality or use Search near me to find rooms.")}
          </p>
        )}
        {discovery.searchedLocation && !discovery.showSaved && (
          <p role="status" className="mt-4 text-primary">
            {t("Rooms in")}: {discovery.searchedLocation}
          </p>
        )}
        {discovery.nearby && (
          <div
            className="mt-4 min-w-0 rounded-lg bg-muted p-4 text-sm break-words text-primary"
            role="status"
            aria-label="Nearby search location"
          >
            <p className="font-semibold">
              {discovery.radius === "all"
                ? t("Searching around")
                : `${t("Searching within")} ${discovery.radius} ${t("km of")}`}{" "}
              {discovery.addressLoading
                ? t("your current location (finding address…)")
                : discovery.nearbyAddress || t("your current GPS location")}
            </p>
            {discovery.nearbyAddress && (
              <p className="mt-1 text-muted-foreground">
                {t(
                  discovery.radius === "all"
                    ? "Showing matching places without a distance limit."
                    : "Distance filter uses your GPS location. Only rooms with a shared map pin inside this radius are shown."
                )}
              </p>
            )}
            {discovery.addressUnavailable && (
              <p className="mt-1 text-muted-foreground">
                {t(
                  discovery.radius === "all"
                    ? "Enter a city or choose a distance filter to search using GPS."
                    : "Address name unavailable; results use your current GPS location."
                )}
              </p>
            )}
            {discovery.nearbyAddress && (
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                title="© OpenStreetMap contributors"
                aria-label="Address attribution: © OpenStreetMap contributors"
                className="mt-1 inline-block text-xs"
              >
                ©
              </a>
            )}
          </div>
        )}
        <p className="mt-6 border-t border-border py-4 text-sm text-muted-foreground">
          {discovery.rooms.length} {t("Rooms")}
        </p>
        {discovery.error && <Alert className="mb-5">{discovery.error}</Alert>}
        {discovery.loading ? (
          <div
            role="status"
            aria-label={t("Loading rooms")}
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {[1, 2, 3].map((value) => (
              <Card key={value} className="h-80 animate-pulse bg-muted" />
            ))}
          </div>
        ) : discovery.rooms.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {discovery.rooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                saved={discovery.saved.includes(room.id)}
                onSave={() => void discovery.toggleSaved(room.id)}
                actions={
                  <ChatOwner
                    roomId={room.id}
                    loggedIn={!!discovery.user}
                    available={room.status !== "BOOKED"}
                  />
                }
              />
            ))}
          </div>
        ) : (
          !discovery.error &&
          (discovery.hasLocation || discovery.showSaved) && (
            <EmptyState title={t("No rooms found")} />
          )
        )}
      </section>
      <section className="mx-4 mb-6 hidden max-w-7xl flex-col items-start justify-between gap-5 rounded-lg bg-primary p-6 text-primary-foreground sm:mx-6 sm:flex sm:flex-row sm:items-center sm:p-8 xl:mx-auto">
        <div>
          <h2 className="text-2xl font-bold">{t("Have a room to rent?")}</h2>
        </div>
        <Button variant="outline" asChild>
          <Link href="/list-room">
            {t("List your room")}
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </section>
      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-5 px-4 py-7 sm:px-6">
          <Brand />
          <Link href="/feedback" className="text-sm font-semibold text-primary">
            {t("Feedback")}
          </Link>
          {discovery.user && (
            <Button
              className="ml-auto"
              disabled={loggingOut}
              onClick={() => void signOut()}
            >
              <LogOut className="size-4" aria-hidden="true" />
              {loggingOut ? t("Logging out…") : t("Log out")}
            </Button>
          )}
        </div>
      </footer>
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 flex justify-around border-t border-border bg-card pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:hidden"
      >
        <Link
          href="#top"
          className="grid min-h-11 min-w-14 justify-items-center gap-1 text-xs text-primary"
        >
          <Search className="size-5" />
          {t("Explore")}
        </Link>
        <Button
          variant="ghost"
          className="grid h-auto min-h-11 min-w-14 gap-1 p-0 text-xs text-primary"
          onClick={discovery.favourites}
        >
          <Heart className="size-5" />
          {t("Saved")}
        </Button>
        <Link
          href="/list-room"
          className="grid min-h-11 min-w-14 justify-items-center gap-1 text-xs text-primary"
        >
          <Home className="size-5" />
          {t("List room")}
        </Link>
        <Link
          href={discovery.user ? "/profile" : "/account"}
          className="grid min-h-11 min-w-14 justify-items-center gap-1 text-xs text-primary"
        >
          <UserRound className="size-5" />
          {discovery.user ? t("Profile") : t("Log in")}
        </Link>
      </nav>
    </main>
  )
}
