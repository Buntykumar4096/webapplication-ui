"use client"

import { DesktopRoomSearch } from "./desktop-room-search"
import { DiscoveryBenefits } from "./discovery-benefits"
import { SelectedSearchFilters } from "./selected-search-filters"
import { MobileSearchFilters } from "./mobile-search-filters"
import { SiteHeader } from "@/components/shell/site-header"
import { useT } from "@/components/shared/app-preferences"

import { useLoadingProgress } from "@/components/shared/loading-progress"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import {
  ArrowRight,
  Heart,
  HousePlus,
  LocateFixed,
  SlidersHorizontal,
  MapPin,
  Search,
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
import { acceptsEnquiries, roomAvailability } from "@/lib/rooms/availability"
import { ChatOwner } from "@/components/features/communication/chat-owner"
import { useDesktopLayout } from "@/hooks/use-desktop-layout"
import { useRoomDiscovery } from "@/hooks/use-room-discovery"
import {
  radiusOptions,
  roomTypes,
  availabilityFilters,
} from "@/config/room-options"

export default function RoomDiscovery() {
  const t = useT()

  const discovery = useRoomDiscovery()
  const desktop = useDesktopLayout()
  const [showFilters, setShowFilters] = useState(false)
  const filtersOpen = showFilters
  const handledSaved = useRef(false)
  const { favourites, explore, user } = discovery
  useEffect(() => {
    const saved = () => favourites()
    const showExplore = () => explore()
    window.addEventListener("kamrawala-show-saved", saved)
    window.addEventListener("kamrawala-show-explore", showExplore)
    if (user && window.location.hash === "#saved" && !handledSaved.current) {
      handledSaved.current = true
      saved()
    }
    return () => {
      window.removeEventListener("kamrawala-show-saved", saved)
      window.removeEventListener("kamrawala-show-explore", showExplore)
    }
  }, [favourites, explore, user])
  useLoadingProgress(
    discovery.loading || discovery.locating || discovery.addressLoading,
    "Finding rooms…"
  )
  return (
    <main className="min-h-screen bg-card sm:bg-background" id="top">
      <SiteHeader
        user={discovery.user}
        savedCount={discovery.saved.length}
        savedView={discovery.showSaved}
      />
      {discovery.user && (
        <div
          role="status"
          className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 pt-4 text-sm text-primary sm:hidden"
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
        <div className="mx-auto grid max-w-[1536px] grid-cols-[0.95fr_1.05fr] gap-6 px-6">
          <div className="py-8 pb-16 lg:py-10 lg:pb-20">
            <p className="mb-5 hidden text-xs font-bold tracking-wider text-primary xl:block xl:text-sm">
              {t("FIND A PLACE THAT FEELS LIKE HOME")}
            </p>
            <h1 className="text-3xl leading-tight font-bold tracking-tight lg:text-4xl xl:text-5xl">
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
            className="h-full min-h-56 xl:min-h-72"
            priority
          />
        </div>
      </section>
      <section
        className="mx-3 mt-3 rounded-2xl bg-muted p-3 sm:hidden"
        aria-label={t("List your room")}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{t("Have a room to rent?")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("Connect with tenants easily.")}
            </p>
          </div>
          <HousePlus
            className="size-9 shrink-0 text-primary"
            aria-hidden="true"
          />
        </div>
        <Button asChild className="mt-3 h-11 w-full rounded-xl">
          <Link href="/list-room">
            <span aria-hidden="true">+</span>
            {t("List your room")}
          </Link>
        </Button>
      </section>
      {desktop && <DesktopRoomSearch discovery={discovery} />}
      {!desktop && (
        <div className="relative mx-auto mt-3 max-w-7xl px-3 sm:hidden">
          <Card className="rounded-2xl p-3 sm:rounded-xl sm:p-6">
            <form onSubmit={discovery.search}>
              <div className="mb-3 flex items-center gap-3 sm:mb-5">
                <Search className="hidden size-5 text-primary sm:block" />
                <div>
                  <h2 className="text-lg font-bold">
                    {t("Find your next room")}
                  </h2>
                </div>
              </div>
              <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto]">
                <Field
                  id="search-location"
                  label={t("City or locality")}
                  className="col-span-2 sm:col-span-1 [&>label]:sr-only sm:[&>label]:not-sr-only"
                >
                  <div className="relative">
                    <MapPin className="absolute top-5 left-2.5 size-4 text-primary sm:top-4 sm:left-3" />
                    <Input
                      id="search-location"
                      className="h-14 rounded-xl pr-28 pl-8 text-sm sm:h-12 sm:rounded-md sm:pr-3 sm:pl-9 sm:text-base sm:placeholder:text-transparent"
                      placeholder={t("City or locality")}
                      value={discovery.form.location}
                      onChange={(event) =>
                        discovery.changeLocation(event.target.value)
                      }
                    />
                    <Button
                      variant="secondary"
                      aria-label={t("Search near me")}
                      disabled={discovery.locating}
                      onClick={() => discovery.nearbySearch()}
                      className="absolute top-1.5 right-1.5 h-11 gap-1.5 rounded-xl px-2.5 text-xs sm:hidden"
                    >
                      <LocateFixed className="size-4" />
                      {t(discovery.locating ? "Locating…" : "Near me")}
                    </Button>
                  </div>
                </Field>
                <Field
                  id="search-budget"
                  label={t("Monthly budget")}
                  className="hidden sm:block"
                >
                  <Input
                    id="search-budget"
                    className="h-12 rounded-xl text-sm sm:rounded-md sm:text-base sm:placeholder:text-transparent"
                    placeholder={"\u20b9 " + t("Any budget")}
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
                <Field
                  id="search-type"
                  label={t("Room type")}
                  className="hidden sm:block"
                >
                  <SelectField
                    id="search-type"
                    placeholder={
                      <span className="sm:hidden">{t("Room type")}</span>
                    }
                    className="rounded-xl text-sm sm:rounded-md"
                    value={discovery.form.type}
                    onValueChange={(value) =>
                      discovery.setForm({
                        ...discovery.form,
                        type: value === "all" ? "" : value,
                      })
                    }
                    options={[
                      { value: "all", label: t("Any room type") },
                      ...roomTypes.map((type) => ({
                        value: type,
                        label: type,
                      })),
                    ]}
                  />
                </Field>
                <div className="col-span-2 grid grid-cols-[auto_1fr] gap-2 sm:contents">
                  <Button
                    variant="outline"
                    className="h-12 gap-1.5 rounded-xl border-primary bg-muted px-3 text-sm font-normal sm:hidden"
                    aria-expanded={!!filtersOpen}
                    aria-controls="search-filters"
                    onClick={() => setShowFilters((v) => !v)}
                  >
                    <SlidersHorizontal className="size-4" />
                    {t("Filters")}
                  </Button>
                  <Button
                    type="submit"
                    size="lg"
                    className="min-w-0 rounded-xl sm:rounded-md"
                  >
                    <Search className="size-4" />
                    {t("Search rooms")}
                  </Button>
                </div>
              </div>
              <SelectedSearchFilters
                form={discovery.form}
                radius={discovery.radius}
                onRemove={discovery.removeFilter}
              />
              {filtersOpen && (
                <MobileSearchFilters
                  form={discovery.form}
                  setForm={discovery.setForm}
                  radius={discovery.radius}
                  changeRadius={discovery.changeRadius}
                  onReset={discovery.resetFilters}
                  onClose={() => setShowFilters(false)}
                />
              )}
              <div id="desktop-search-filters" className="hidden sm:block">
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
                  <Field id="search-availability" label={t("Availability")}>
                    <SelectField
                      id="search-availability"
                      value={discovery.form.availability || "ALL"}
                      onValueChange={(value) =>
                        discovery.setForm({
                          ...discovery.form,
                          availability: value,
                          moveInDate: "",
                        })
                      }
                      options={availabilityFilters}
                    />
                  </Field>
                  {discovery.form.availability === "UPCOMING" && (
                    <Field
                      id="move-in-date"
                      label={t("Preferred move-in date")}
                    >
                      <Input
                        id="move-in-date"
                        type="date"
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
                    className="hidden sm:inline-flex"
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
              </div>
            </form>
          </Card>
        </div>
      )}
      <DiscoveryBenefits />
      <section
        id="rooms"
        className="mx-auto max-w-[1536px] scroll-mt-28 px-4 py-12 sm:px-6 sm:py-8"
      >
        <PageHeader
          title={
            discovery.showSaved
              ? t("Your saved rooms")
              : desktop && discovery.searchedLocation
                ? t("Rooms in") + " " + discovery.searchedLocation
                : t("Available rooms")
          }
        />

        {discovery.searchedLocation && !discovery.showSaved && (
          <p role="status" className="mt-4 text-primary sm:hidden">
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
        <p className="mt-6 border-t border-border py-4 text-sm text-muted-foreground sm:mt-2 sm:border-0 sm:pt-0">
          {discovery.rooms.length} {t("Rooms")}
        </p>
        {discovery.error && <Alert className="mb-5">{discovery.error}</Alert>}
        {discovery.loading ? (
          <div
            role="status"
            aria-label={t("Loading rooms")}
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[1, 2, 3].map((value) => (
              <Card key={value} className="h-80 animate-pulse bg-muted" />
            ))}
          </div>
        ) : discovery.rooms.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {discovery.rooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                desktopLayout
                loggedIn={!!discovery.user}
                saved={discovery.saved.includes(room.id)}
                onSave={() => void discovery.toggleSaved(room.id)}
                actions={
                  acceptsEnquiries(room) ? (
                    <ChatOwner
                      iconOnly={
                        roomAvailability(room).status === "UPCOMING_VACANCY"
                      }
                      desktopIconOnly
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
    </main>
  )
}
