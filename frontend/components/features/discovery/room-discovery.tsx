"use client"

import { SiteHeader } from "@/components/shell/site-header"
import { useT } from "@/components/shared/app-preferences"

import { useLoadingProgress } from "@/components/shared/loading-progress"
import Link from "next/link"
import {
  ArrowRight,
  Heart,
  Home,
  MapPin,
  Search,
  UserRound,
} from "lucide-react"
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
import { acceptsEnquiries } from "@/lib/rooms/availability"
import { ChatOwner } from "@/components/features/communication/chat-owner"
import { useRoomDiscovery } from "@/hooks/use-room-discovery"
import {
  radiusOptions,
  roomTypes,
  availabilityFilters,
} from "@/config/room-options"

export default function RoomDiscovery() {
  const t = useT()

  const discovery = useRoomDiscovery()
  useLoadingProgress(
    discovery.loading || discovery.locating || discovery.addressLoading,
    "Finding rooms…"
  )
  return (
    <main
      className="min-h-screen bg-card pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-0"
      id="top"
    >
      <SiteHeader user={discovery.user} />
      {discovery.user && (
        <div
          role="status"
          className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 pt-4 text-sm text-primary sm:px-6"
        >
          <span className="size-2 rounded-full bg-success" />
          <strong>{t("Signed in")}</strong>

          <span className="min-w-0 break-all">· {discovery.user.name}</span>
          <Button
            variant="ghost"
            className="ml-auto hidden sm:inline-flex"
            onClick={discovery.favourites}
          >
            <Heart className="size-4" />
            {t("Saved")}
            {discovery.saved.length ? ` (${discovery.saved.length})` : ""}
          </Button>
        </div>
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
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
              <Field id="search-availability" label={t("Availability")}>
                <SelectField
                  id="search-availability"
                  value={discovery.form.availability || "ALL"}
                  onValueChange={(value) =>
                    discovery.setForm({
                      ...discovery.form,
                      availability: value,
                    })
                  }
                  options={availabilityFilters}
                />
              </Field>
              {discovery.form.availability === "DATE" && (
                <Field
                  id="move-in-date"
                  label={t("Preferred move-in date")}
                  required
                >
                  <Input
                    id="move-in-date"
                    type="date"
                    required
                    value={discovery.form.moveInDate || ""}
                    onChange={(e) =>
                      discovery.setForm({
                        ...discovery.form,
                        moveInDate: e.target.value,
                      })
                    }
                  />
                </Field>
              )}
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
                  options={radiusOptions}
                  className="h-10 w-24"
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
                loggedIn={!!discovery.user}
                saved={discovery.saved.includes(room.id)}
                onSave={() => void discovery.toggleSaved(room.id)}
                actions={
                  acceptsEnquiries(room) ? (
                    <ChatOwner
                      roomId={room.id}
                      loggedIn={!!discovery.user}
                      available={acceptsEnquiries(room)}
                    />
                  ) : null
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
