"use client"

import { useEffect, useRef, useState } from "react"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useT } from "@/components/shared/app-preferences"
import { createRoom, reverseAddress } from "@/lib/rooms/room-api"
import { roomTypes } from "@/config/room-options"
import { normalizeBadges } from "@/config/room-badges"
import {
  defaultAvailability,
  availabilityPayload,
  indiaToday,
} from "@/lib/rooms/availability"
import type { RoomAvailability } from "@/types"
import type { Coordinates } from "@/types"
import { api, ApiError } from "@/lib/api"

export type RoomPhoto = { name: string; url: string; file?: File; id?: number }
export type ListingForm = {
  title: string
  type: string
  city: string
  locality: string
  address: string
  pinCode: string
  rent: string
  contact: string
  description: string
}
const initial: ListingForm = {
  title: "",
  type: "",
  city: "",
  locality: "",
  address: "",
  pinCode: "",
  rent: "",
  contact: "",
  description: "",
}

export function useListRoom(editId?: number) {
  const t = useT()
  const account = useCurrentUser()
  const [availability, setAvailability] =
    useState<RoomAvailability>(defaultAvailability)
  const originalExpected = useRef<string | null>(null)
  const [otherType, setOtherType] = useState("")
  const [form, setForm] = useState(initial)
  const [photos, setPhotos] = useState<RoomPhoto[]>([])
  const [error, setError] = useState("")
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [success, setSuccess] = useState(false)
  const [createdId, setCreatedId] = useState<number | null>(editId || null)
  const [contactConsent, setContactConsent] = useState(false)
  const [badges, setBadges] = useState<string[]>([])
  const [shareLocation, setShareLocation] = useState(false)
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState("")
  const [accuracy, setAccuracy] = useState<number | null>(null)
  const locationVersion = useRef(0)
  const addressRequest = useRef<AbortController | null>(null)
  const [resolvingAddress, setResolvingAddress] = useState(false)
  const [addressFound, setAddressFound] = useState(false)
  const [resolvedAddress, setResolvedAddress] = useState("")
  const [saving, setSaving] = useState(false)
  const urls = useRef(new Set<string>())
  const submitting = useRef(false)
  const [editLoading, setEditLoading] = useState(!!editId)
  const [editReady, setEditReady] = useState(!editId)
  useEffect(() => {
    if (!editId || !account.user) return
    const controller = new AbortController()
    api(`/owner/properties/${editId}`, { signal: controller.signal }, true)
      .then((response) => response.json())
      .then((data) => {
        if (controller.signal.aborted) return
        const p = data.property
        setForm({
          title: p.title,
          type: roomTypes.includes(p.type) ? p.type : "Other",
          city: p.city,
          locality: p.locality,
          address: p.address || "",
          pinCode: p.pinCode || "",
          rent: String(p.monthlyRentPaise / 100),
          contact: p.contactPhone || "",
          description: p.description || "",
        })
        setAvailability(
          p.availability || {
            ...defaultAvailability,
            status: p.status === "BOOKED" ? "OCCUPIED" : "AVAILABLE_NOW",
          }
        )
        originalExpected.current = p.availability?.expectedDate || null
        setOtherType(roomTypes.includes(p.type) ? "" : p.type)
        setBadges(normalizeBadges(p.badges || []))
        setContactConsent(p.contactConsent)
        setShareLocation(p.locationShared === true)
        setCoordinates(
          p.latitude != null && p.longitude != null
            ? { latitude: p.latitude, longitude: p.longitude }
            : null
        )
        setPhotos(
          data.photos.map((photo: { id: number; url: string }) => ({
            id: photo.id,
            url: photo.url,
            name: "Room photo",
          }))
        )
        setEditReady(true)
      })
      .catch((failure) => {
        if (!controller.signal.aborted)
          setError(
            failure instanceof Error ? failure.message : "Unable to load room."
          )
      })
      .finally(() => {
        if (!controller.signal.aborted) setEditLoading(false)
      })
    return () => controller.abort()
  }, [editId, account.user])

  useEffect(() => {
    const activeUrls = urls.current
    const generation = locationVersion
    return () => {
      activeUrls.forEach((url) => URL.revokeObjectURL(url))
      generation.current++
      addressRequest.current?.abort()
    }
  }, [])

  function change<K extends keyof ListingForm>(key: K, value: ListingForm[K]) {
    if (key === "city" || key === "locality") {
      locationVersion.current++
      addressRequest.current?.abort()
      setResolvingAddress(false)
      setAddressFound(false)
      setResolvedAddress("")
      setLocating(false)
    }
    setForm((previous) => ({ ...previous, [key]: value }))
    setFieldErrors((previous) => ({ ...previous, [key]: "" }))
    setError("")
  }
  function addPhotos(files: FileList | null) {
    if (!files) return
    const remaining = 8 - photos.length
    const candidates = Array.from(files)
    const valid = candidates.filter(
      (file) =>
        ["image/jpeg", "image/png"].includes(file.type) &&
        file.size > 0 &&
        file.size <= 5 * 1024 * 1024
    )
    if (valid.length !== candidates.length)
      setError("Please choose JPG or PNG photos up to 5 MB each.")
    else if (candidates.length > remaining)
      setError("You can add up to 8 photos.")
    else setError("")
    const added = valid.slice(0, remaining).map((file) => {
      const url = URL.createObjectURL(file)
      urls.current.add(url)
      return { name: file.name, url, file }
    })
    setPhotos((previous) => [...previous, ...added])
    if (added.length)
      setFieldErrors((previous) => ({ ...previous, photos: "" }))
  }
  function removePhoto(index: number) {
    const url = photos[index].url
    URL.revokeObjectURL(url)
    urls.current.delete(url)
    setPhotos((previous) => previous.filter((_, i) => i !== index))
  }
  function clearLocation() {
    locationVersion.current++
    addressRequest.current?.abort()
    setCoordinates(null)
    setShareLocation(false)
    setAccuracy(null)
    setLocating(false)
    setResolvingAddress(false)
    setResolvedAddress("")
    setAddressFound(false)
    setLocationError("")
  }
  async function selectLocation(
    point: Coordinates,
    fillEmpty = false,
    locationAccuracy: number | null = null
  ) {
    const version = ++locationVersion.current
    addressRequest.current?.abort()
    const controller = new AbortController()
    addressRequest.current = controller
    setCoordinates(point)
    setAccuracy(locationAccuracy)
    setLocating(false)
    setLocationError("")
    setResolvedAddress("")
    setAddressFound(false)
    setResolvingAddress(true)
    try {
      const address = await (async () => {
        try {
          return await reverseAddress(point, controller.signal)
        } catch (failure) {
          if (
            !(failure instanceof ApiError) ||
            failure.status !== 429 ||
            controller.signal.aborted
          )
            throw failure
          await new Promise((resolve) => window.setTimeout(resolve, 1100))
          if (controller.signal.aborted)
            throw new DOMException("Aborted", "AbortError")
          return reverseAddress(point, controller.signal)
        }
      })()
      if (controller.signal.aborted || version !== locationVersion.current)
        return
      setForm((previous) => ({
        ...previous,
        address:
          fillEmpty && previous.address.trim()
            ? previous.address
            : address.address.slice(0, 300),
        pinCode:
          fillEmpty && previous.pinCode
            ? previous.pinCode
            : address.pinCode || "",
        city: fillEmpty && previous.city.trim() ? previous.city : address.city,
        locality:
          fillEmpty && previous.locality.trim()
            ? previous.locality
            : address.locality,
      }))
      setResolvedAddress(
        address.address ||
          [address.locality, address.city].filter(Boolean).join(", ")
      )
      setAddressFound(true)
      setFieldErrors((previous) => ({ ...previous, city: "", locality: "" }))
    } catch {
      if (!controller.signal.aborted)
        setLocationError(
          "Room map pin is saved. Enter city, locality and address manually if the address could not be found."
        )
    } finally {
      if (!controller.signal.aborted && version === locationVersion.current)
        setResolvingAddress(false)
    }
  }
  function locate() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationError(
        "Location requires HTTPS or localhost in a supported browser."
      )
      return
    }
    const version = ++locationVersion.current
    addressRequest.current?.abort()
    setResolvingAddress(false)
    setLocating(true)
    setLocationError("")
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (version !== locationVersion.current) return
        void selectLocation(
          {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
          true,
          position.coords.accuracy
        )
      },
      (failure) => {
        if (version !== locationVersion.current) return
        setLocating(false)
        setLocationError(
          failure.code === 1
            ? "Location permission blocked. Allow location for this site in your browser and turn on device location."
            : failure.code === 3
              ? "Location request timed out. Check device location and try again."
              : "Device location is unavailable. Turn on location services and try again."
        )
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    )
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    if (editId && !editReady) return
    const paise = Math.round(Number(form.rent) * 100)
    const issues: Record<string, string> = {}
    if (!form.title.trim()) issues.title = "Enter the room title."
    if (!form.type) issues.type = "Select a room type."
    if (form.type === "Other" && !otherType.trim())
      issues.type = "Enter the other room type."
    if (!form.rent.trim()) issues.rent = "Enter the monthly rent."
    else if (!Number.isFinite(paise) || paise <= 0 || paise > 1000000000)
      issues.rent = "Enter a monthly rent between ₹1 and ₹1,00,00,000."
    if (!form.city.trim())
      issues.city = "Enter the city or use current location."
    if (!form.locality.trim())
      issues.locality = "Enter the locality / area or use current location."
    if (form.pinCode && !/^[1-9][0-9]{5}$/.test(form.pinCode))
      issues.pinCode = "Enter a valid 6-digit PIN code."
    if (form.contact && !/^\d{10}$/.test(form.contact))
      issues.contact =
        "Enter a valid 10-digit mobile number, or leave it blank."
    if (availability.status === "UPCOMING_VACANCY") {
      if (!availability.expectedDate)
        issues.availability = "Expected availability date is required."
      else if (
        availability.expectedDate <= indiaToday() &&
        availability.expectedDate !== originalExpected.current
      )
        issues.availability = "Choose a future expected availability date."
      if (availability.advanceVisits && !availability.occupantConsent)
        issues.availability =
          "Confirm occupant consent before allowing advance visits."
    }
    if (!photos.length) issues.photos = "Add at least one room photo."
    if (!account.loading && !account.user)
      issues.account = "Log in or sign up before adding your room."
    setFieldErrors(issues)
    if (Object.keys(issues).length) {
      setError(Object.values(issues).map(t).join(" "))
      const ids: Record<string, string> = {
        photos: "room-photos",
        pinCode: "pin-code",
        account: "listing-login",
      }
      const first = Object.keys(issues)[0]
      const element = document.getElementById(ids[first] || first)
      element?.scrollIntoView({ behavior: "smooth", block: "center" })
      if (first === "photos")
        element?.querySelector("button")?.focus({ preventScroll: true })
      else element?.focus({ preventScroll: true })
      return
    }
    if (account.loading) {
      setError("Please wait while your account loads.")
      return
    }
    submitting.current = true
    setSaving(true)
    setError("")
    try {
      const body = new FormData()
      body.append(
        "property",
        new Blob(
          [
            JSON.stringify({
              title: form.title.trim(),
              type: form.type === "Other" ? otherType.trim() : form.type,
              city: form.city.trim(),
              locality: form.locality.trim(),
              address: form.address.trim() || null,
              pinCode: form.pinCode || null,
              monthlyRentPaise: paise,
              description: form.description.trim(),
              badges,
              locationShared: shareLocation && !!coordinates,
              latitude: coordinates?.latitude ?? null,
              longitude: coordinates?.longitude ?? null,
              contactPhone: form.contact || null,
              contactConsent: false,
              availability: availabilityPayload(availability),
            }),
          ],
          { type: "application/json" }
        )
      )
      photos.forEach((photo) => {
        if (photo.file) body.append("images", photo.file)
      })
      if (editId) {
        body.append(
          "retainedPhotoIds",
          new Blob(
            [
              JSON.stringify(
                photos
                  .filter((photo) => photo.id != null)
                  .map((photo) => photo.id)
              ),
            ],
            { type: "application/json" }
          )
        )
        await api(`/owner/properties/${editId}`, { method: "PUT", body }, true)
      } else {
        const created = await createRoom(body)
        setCreatedId(created.id)
      }
      setSuccess(true)
      window.scrollTo({ top: 0, behavior: "smooth" })
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to add your room. Please try again."
      )
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }
  return {
    ...account,
    editLoading,
    editReady,
    form,
    availability,
    setAvailability,
    change,
    photos,
    addPhotos,
    removePhoto,
    error: error || account.error,
    fieldErrors,
    success,
    createdId,
    otherType,
    setOtherType,
    contactConsent,
    setContactConsent,
    coordinates,
    badges,
    setBadges,
    shareLocation,
    setShareLocation,
    locating,
    locationError,
    accuracy,
    resolvingAddress,
    addressFound,
    resolvedAddress,
    saving,
    locate,
    selectLocation,
    clearLocation,
    submit,
  }
}
