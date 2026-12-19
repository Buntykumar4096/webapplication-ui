"use client"

import { useT } from "@/components/shared/app-preferences"

import { useLoadingProgress } from "@/components/shared/loading-progress"
import Link from "next/link"
import { useState } from "react"
import { RoomMapPicker } from "./room-map-picker"
import { ArrowRight, CheckCircle2, Home, MapPin } from "lucide-react"
import { useListRoom } from "@/hooks/use-list-room"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { PageHeader } from "@/components/shell/page-header"
import { RoomImage } from "@/components/shared/room-image"
import { PhotoUpload } from "@/components/features/owner/photo-upload"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SelectField } from "@/components/ui/select-field"
import { Textarea } from "@/components/ui/textarea"
import { GeneratePosterButton } from "@/components/features/posters/generate-poster"
import { roomBadges } from "@/config/room-badges"
import { roomTypes } from "@/config/room-options"
import { formatRent } from "@/lib/format"

export default function ListRoomForm({ editId }: { editId?: number }) {
  const t = useT()

  const listing = useListRoom(editId)
  const [choosingLocation, setChoosingLocation] = useState(false)
  useLoadingProgress(
    listing.loading ||
      (!!listing.user && listing.editLoading) ||
      listing.saving,
    listing.saving ? "Saving your room…" : "Loading room details…"
  )
  if (editId && listing.user && (listing.editLoading || !listing.editReady))
    return (
      <main className="min-h-screen">
        <WorkspaceHeader />
        <div className="mx-auto max-w-xl p-6">
          {listing.editLoading ? (
            <p role="status">{t("Loading room details…")}</p>
          ) : (
            <>
              <Alert>{listing.error}</Alert>
              <Link
                href="/profile"
                className="mt-4 inline-block text-primary underline"
              >
                {t("My rooms")}
              </Link>
            </>
          )}
        </div>
      </main>
    )
  if (listing.loading || !listing.user)
    return (
      <main className="min-h-screen">
        <WorkspaceHeader />
        <Card className="mx-4 my-8 max-w-xl p-6 sm:mx-auto">
          <h1 className="text-2xl font-bold">{t("List your room")}</h1>
          {listing.loading ? (
            <p role="status" className="mt-4">
              {t("Please wait…")}
            </p>
          ) : (
            <>
              <p className="mt-4">
                {t("Log in before filling in your room details.")}
              </p>
              {listing.error && <Alert className="mt-4">{listing.error}</Alert>}
              <Button asChild className="mt-5">
                <Link href="/account">{t("Log in / Sign up")}</Link>
              </Button>
            </>
          )}
        </Card>
      </main>
    )
  return (
    <main className="min-h-screen">
      <WorkspaceHeader />
      {listing.success ? (
        <Card className="mx-4 my-12 max-w-xl p-7 text-center sm:mx-auto">
          <CheckCircle2 className="mx-auto mb-5 size-14 text-success" />
          <h1 className="text-3xl font-bold tracking-tight">
            {t(
              editId ? "Room updated successfully." : "Your room is now listed."
            )}
          </h1>
          <div className="my-6 overflow-hidden rounded-lg border border-border text-left">
            <RoomImage
              src={listing.photos[0]?.url || null}
              alt="Room cover"
              className="h-56"
            />
            <div className="p-5">
              <h2 className="text-xl font-bold">{listing.form.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {listing.form.type} · {listing.form.locality},{" "}
                {listing.form.city}
              </p>
              <p className="mt-4 text-xl font-bold">
                {formatRent(Math.round(Number(listing.form.rent) * 100))}
                <small className="text-sm font-normal text-muted-foreground">
                  {" "}
                  {t("/ month")}
                </small>
              </p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t(
              editId
                ? "Your changes have been saved."
                : "Your room is visible in location searches unless it has been restricted by an administrator."
            )}
          </p>
          {listing.createdId && (
            <div className="mt-5">
              <GeneratePosterButton roomId={listing.createdId} />
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link href="/profile">
                {t("My rooms")}
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/">{t("Find rooms")}</Link>
            </Button>
          </div>
        </Card>
      ) : (
        <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
          <PageHeader
            eyebrow={t("FOR ROOM OWNERS")}
            title={t(editId ? "Edit room" : "List your room")}
          />
          <div className="mt-7 grid items-start gap-6">
            <Card className="p-5 sm:p-8">
              <form onSubmit={listing.submit} noValidate>
                <div className="mb-5 flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-lg bg-muted text-primary">
                    <Home className="size-6" />
                  </span>
                  <div>
                    <h2 className="text-xl font-bold">
                      {t("Tell us about your room")}
                    </h2>
                  </div>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field
                    id="title"
                    error={listing.fieldErrors.title}
                    label={t("Room title")}
                    required
                    className="sm:col-span-2"
                  >
                    <Input
                      id="title"
                      aria-invalid={!!listing.fieldErrors.title}
                      aria-describedby={
                        listing.fieldErrors.title ? "title-error" : undefined
                      }
                      className="h-12 text-base"
                      maxLength={100}
                      placeholder={t("Room title")}
                      value={listing.form.title}
                      onChange={(event) =>
                        listing.change("title", event.target.value)
                      }
                      required
                    />
                  </Field>
                  <Field
                    id="type"
                    error={listing.fieldErrors.type}
                    label={t("Room type")}
                    required
                  >
                    <SelectField
                      id="type"
                      invalid={!!listing.fieldErrors.type}
                      describedBy={
                        listing.fieldErrors.type ? "type-error" : undefined
                      }
                      value={listing.form.type}
                      onValueChange={(value) => listing.change("type", value)}
                      placeholder={t("Select room type")}
                      options={roomTypes.map((type) => ({
                        value: type,
                        label: type,
                      }))}
                    />
                  </Field>
                  <Field
                    id="rent"
                    error={listing.fieldErrors.rent}
                    label={t("Monthly rent")}
                    required
                  >
                    <div className="relative">
                      <span className="absolute top-3 left-3 text-muted-foreground">
                        ₹
                      </span>
                      <Input
                        id="rent"
                        aria-invalid={!!listing.fieldErrors.rent}
                        aria-describedby={
                          listing.fieldErrors.rent ? "rent-error" : undefined
                        }
                        className="h-12 pr-20 pl-8 text-base"
                        type="number"
                        min="1"
                        max="10000000"
                        step="0.01"
                        placeholder={t("Monthly rent")}
                        value={listing.form.rent}
                        onChange={(event) =>
                          listing.change("rent", event.target.value)
                        }
                        required
                      />
                      <span className="absolute top-4 right-3 text-xs text-muted-foreground">
                        {t("/ month")}
                      </span>
                    </div>
                  </Field>
                  <fieldset className="col-span-full min-w-0">
                    <legend className="text-base font-semibold">
                      {t("Room highlights (optional)")}
                    </legend>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t("Select any that apply, or leave all unselected.")}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {roomBadges.map((badge) => {
                        const selected = listing.badges.includes(badge)
                        return (
                          <Button
                            key={badge}
                            type="button"
                            aria-pressed={selected}
                            variant={selected ? "default" : "outline"}
                            className={
                              "h-auto min-h-10 max-w-full rounded-full border px-3 py-2 text-sm font-medium break-words whitespace-normal transition-colors focus-visible:outline-2 focus-visible:outline-ring " +
                              (selected
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card text-foreground hover:border-primary/60")
                            }
                            onClick={() =>
                              listing.setBadges((previous) =>
                                selected
                                  ? previous.filter((item) => item !== badge)
                                  : [...previous, badge]
                              )
                            }
                          >
                            {selected && (
                              <span aria-hidden="true" className="mr-1">
                                ✓
                              </span>
                            )}
                            {t(badge)}
                          </Button>
                        )
                      })}
                    </div>
                  </fieldset>
                  <Field
                    id="room-location"
                    label={t("Room location (optional)")}
                    className="sm:col-span-2"
                  >
                    <Button
                      id="room-location"
                      variant="secondary"
                      className="w-fit max-w-full whitespace-normal"
                      disabled={listing.locating || listing.resolvingAddress}
                      onClick={listing.locate}
                    >
                      <MapPin className="size-4" aria-hidden="true" />
                      {listing.resolvingAddress
                        ? t("Finding address…")
                        : listing.locating
                          ? t("Getting location…")
                          : listing.accuracy !== null
                            ? t("Refresh live location")
                            : t("Use current location at the room")}
                    </Button>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        onClick={() => setChoosingLocation((value) => !value)}
                      >
                        {t("Choose room on map")}
                      </Button>
                      {listing.coordinates && (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            listing.clearLocation()
                            setChoosingLocation(false)
                          }}
                        >
                          {t("Remove map location")}
                        </Button>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "Use current location only when you are at the room. Otherwise choose the room on the map. Sharing a map pin is optional."
                      )}
                    </p>
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="share-room-map"
                        checked={listing.shareLocation}
                        disabled={!listing.coordinates}
                        onCheckedChange={(value) =>
                          listing.setShareLocation(value === true)
                        }
                      />
                      <Label htmlFor="share-room-map">
                        {t("Share this room map pin publicly (optional)")}
                      </Label>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {t(
                        "Map sharing is off by default. Selecting GPS or a pin does not share it until you enable this option."
                      )}
                    </p>
                    {choosingLocation && (
                      <RoomMapPicker
                        initial={listing.coordinates}
                        query={[listing.form.locality, listing.form.city]
                          .filter(Boolean)
                          .join(", ")}
                        onChoose={(point) => {
                          void listing.selectLocation(point)
                          setChoosingLocation(false)
                        }}
                        onCancel={() => setChoosingLocation(false)}
                      />
                    )}
                    {listing.coordinates && (
                      <p role="status" className="text-sm text-primary">
                        {t("Room map pin saved")}:{" "}
                        {listing.coordinates.latitude.toFixed(5)},{" "}
                        {listing.coordinates.longitude.toFixed(5)}
                      </p>
                    )}
                    {listing.coordinates && listing.resolvedAddress && (
                      <p role="status" className="text-sm text-primary">
                        {listing.resolvedAddress}
                      </p>
                    )}
                    {listing.locationError && (
                      <Alert>{listing.locationError}</Alert>
                    )}
                    {listing.addressFound && (
                      <a
                        href="https://www.openstreetmap.org/copyright"
                        target="_blank"
                        rel="noreferrer"
                        title="© OpenStreetMap contributors"
                        aria-label="Address attribution: © OpenStreetMap contributors"
                        className="w-fit text-xs text-muted-foreground"
                      >
                        ©
                      </a>
                    )}
                  </Field>
                  <Field
                    id="city"
                    error={listing.fieldErrors.city}
                    label={t("City")}
                    required
                  >
                    <Input
                      id="city"
                      aria-invalid={!!listing.fieldErrors.city}
                      aria-describedby={
                        listing.fieldErrors.city ? "city-error" : undefined
                      }
                      className="h-12 text-base"
                      maxLength={100}
                      placeholder={t("City")}
                      value={listing.form.city}
                      onChange={(event) =>
                        listing.change("city", event.target.value)
                      }
                      required
                    />
                  </Field>
                  <Field
                    id="locality"
                    error={listing.fieldErrors.locality}
                    label={t("Locality / area")}
                    required
                  >
                    <Input
                      id="locality"
                      aria-invalid={!!listing.fieldErrors.locality}
                      aria-describedby={
                        listing.fieldErrors.locality
                          ? "locality-error"
                          : undefined
                      }
                      className="h-12 text-base"
                      maxLength={100}
                      placeholder={t("Locality / area")}
                      value={listing.form.locality}
                      onChange={(event) =>
                        listing.change("locality", event.target.value)
                      }
                      required
                    />
                  </Field>
                  <Field
                    id="address"
                    label={t("Address")}
                    className="sm:col-span-2"
                  >
                    <Textarea
                      id="address"
                      rows={2}
                      maxLength={300}
                      autoComplete="street-address"
                      className="text-base"
                      placeholder="House / building, street, landmark"
                      value={listing.form.address}
                      onChange={(event) =>
                        listing.change("address", event.target.value)
                      }
                    />
                  </Field>
                  <Field
                    id="pin-code"
                    error={listing.fieldErrors.pinCode}
                    label={t("PIN code")}
                  >
                    <Input
                      id="pin-code"
                      aria-invalid={!!listing.fieldErrors.pinCode}
                      aria-describedby={
                        listing.fieldErrors.pinCode
                          ? "pin-code-error"
                          : undefined
                      }
                      className="h-12 text-base"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      maxLength={6}
                      pattern="[1-9][0-9]{5}"
                      placeholder={t("6-digit PIN code")}
                      value={listing.form.pinCode}
                      onChange={(event) =>
                        listing.change(
                          "pinCode",
                          event.target.value.replace(/\D/g, "")
                        )
                      }
                    />
                  </Field>

                  <Field
                    id="contact"
                    error={listing.fieldErrors.contact}
                    label={t("Your mobile number (optional)")}
                    className="sm:col-span-2"
                  >
                    <Input
                      id="contact"
                      aria-invalid={!!listing.fieldErrors.contact}
                      aria-describedby={
                        listing.fieldErrors.contact
                          ? "contact-error"
                          : undefined
                      }
                      className="h-12 text-base"
                      type="tel"
                      autoComplete="tel-national"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder={t("Enter your 10-digit mobile number")}
                      value={listing.form.contact}
                      onChange={(event) =>
                        listing.change(
                          "contact",
                          event.target.value.replace(/\D/g, "")
                        )
                      }
                    />
                  </Field>
                  <div className="flex items-start gap-3 sm:col-span-2">
                    <Checkbox
                      id="contact-consent"
                      className="mt-0.5"
                      checked={listing.contactConsent}
                      onCheckedChange={(value) =>
                        listing.setContactConsent(value === true)
                      }
                    />
                    <Label
                      htmlFor="contact-consent"
                      className="text-sm leading-relaxed font-normal text-muted-foreground"
                    >
                      {t(
                        "Allow logged-in users to see my phone number to contact me."
                      )}
                    </Label>
                  </div>
                  <Field
                    id="description"
                    label={t("Owner note (optional)")}
                    hint={t(
                      "This note will be visible to people viewing your room. Maximum 500 characters."
                    )}
                    className="sm:col-span-2"
                  >
                    <Textarea
                      id="description"
                      rows={3}
                      className="text-base"
                      maxLength={500}
                      placeholder={t(
                        "Example: Families preferred. Water available all day. Call after 6 pm."
                      )}
                      value={listing.form.description}
                      onChange={(event) =>
                        listing.change("description", event.target.value)
                      }
                    />
                  </Field>
                </div>
                <div className="my-7 border-t border-border" />
                <PhotoUpload
                  photos={listing.photos}
                  onAdd={listing.addPhotos}
                  onRemove={listing.removePhoto}
                />
                {listing.fieldErrors.photos && (
                  <p
                    id="room-photos-error"
                    className="mt-2 text-sm text-destructive"
                  >
                    {listing.fieldErrors.photos}
                  </p>
                )}
                {listing.error && (
                  <Alert className="mt-5">{listing.error}</Alert>
                )}
                {!listing.loading && !listing.user && (
                  <p className="mt-5 text-sm text-muted-foreground">
                    <Link
                      id="listing-login"
                      href="/account"
                      className="font-semibold text-primary underline"
                    >
                      {t("Log in or sign up")}
                    </Link>{" "}
                    {t("before adding your room.")}
                  </p>
                )}
                <div className="mt-7 flex flex-col justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
                  <Button
                    type="submit"
                    size="lg"
                    disabled={listing.saving || listing.loading}
                  >
                    {t(
                      listing.saving
                        ? "Please wait…"
                        : editId
                          ? "Save changes"
                          : "Add room"
                    )}
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        </div>
      )}
    </main>
  )
}
