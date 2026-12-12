"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useCurrentUser } from "@/hooks/use-current-user"
import { defaultSearch } from "@/config/room-options"
import {
  searchRooms,
  reverseAddress,
  savedIds,
  savedRooms,
  setSaved,
} from "@/lib/rooms/room-api"
import type { Coordinates, Room, RoomSearch } from "@/types"

export function useRoomDiscovery() {
  const router = useRouter()
  const account = useCurrentUser()
  const [form, setForm] = useState<RoomSearch>(defaultSearch)
  const [rooms, setRooms] = useState<Room[]>([])
  const [saved, setSavedState] = useState<number[]>([])
  const [showSaved, setShowSaved] = useState(false)
  const [selected, setSelected] = useState<Room | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [searchedLocation, setSearchedLocation] = useState("")
  const [hasLocation, setHasLocation] = useState(false)
  const [locating, setLocating] = useState(false)
  const [radius, setRadius] = useState("5")
  const [coordinates, setCoordinates] = useState<Coordinates | undefined>()
  const nearbyTerms = useRef("")
  const currentFilters = useRef({ form, radius })
  useEffect(() => {
    currentFilters.current = { form, radius }
  }, [form, radius])
  const [nearbyAddress, setNearbyAddress] = useState("")
  const [addressLoading, setAddressLoading] = useState(false)
  const [addressUnavailable, setAddressUnavailable] = useState(false)
  const locationGeneration = useRef(0)
  const addressRequest = useRef<AbortController | null>(null)
  const requestRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const generation = locationGeneration
    return () => {
      generation.current++
      addressRequest.current?.abort()
      requestRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!account.user) return
    let active = true
    savedIds()
      .then((ids) => {
        if (active) setSavedState(ids)
      })
      .catch(() => {
        if (active) setError("Saved rooms could not be loaded.")
      })
    return () => {
      active = false
    }
  }, [account.user])

  const load = useCallback(
    async (
      search: RoomSearch,
      point?: Coordinates,
      distance = "5",
      favourites = false
    ) => {
      requestRef.current?.abort()
      if (!favourites && !point && !search.location.trim()) {
        setRooms([])
        setLoading(false)
        setHasLocation(false)
        setShowSaved(false)
        setSearchedLocation("")
        setError("Choose a city/locality or use Search near me to find rooms.")
        return
      }
      const request = new AbortController()
      requestRef.current = request
      setLoading(true)
      setError("")
      setShowSaved(favourites)
      setCoordinates(point)
      setHasLocation(!favourites)
      setSearchedLocation(point ? "" : search.location.trim())
      try {
        const values = favourites
          ? await savedRooms(request.signal)
          : await searchRooms(search, point, distance, request.signal)
        if (!request.signal.aborted) setRooms(values)
      } catch (error) {
        if (!request.signal.aborted)
          setError(
            error instanceof Error ? error.message : "Unable to load rooms."
          )
      } finally {
        if (!request.signal.aborted) setLoading(false)
      }
    },
    []
  )

  function scrollToRooms() {
    document.getElementById("rooms")?.scrollIntoView({ behavior: "smooth" })
  }
  function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void load(
      coordinates ? { ...form, location: nearbyTerms.current } : form,
      coordinates,
      radius
    )
    scrollToRooms()
  }
  function clearNearby() {
    locationGeneration.current++
    addressRequest.current?.abort()
    setLocating(false)
    setAddressLoading(false)
    setNearbyAddress("")
    nearbyTerms.current = ""
    setAddressUnavailable(false)
    setCoordinates(undefined)
  }
  function changeLocation(location: string) {
    requestRef.current?.abort()
    setRooms([])
    setHasLocation(false)
    setSearchedLocation("")
    setShowSaved(false)
    setLoading(false)
    clearNearby()
    setForm((previous) => ({ ...previous, location }))
  }
  function reset() {
    clearNearby()
    setForm(defaultSearch)
    void load(defaultSearch)
  }
  function favourites() {
    if (!account.user) {
      router.push("/account")
      return
    }
    clearNearby()
    void load(defaultSearch, undefined, radius, true)
    scrollToRooms()
  }
  function nearbySearch() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setError(
        "Location needs HTTPS or localhost and device location services."
      )
      return
    }
    clearNearby()
    setError("")
    setLocating(true)
    const generation = locationGeneration.current
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (generation !== locationGeneration.current) return
        const point = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }
        setForm((previous) => ({ ...previous, location: "" }))
        void load({ ...form, location: "" }, point, radius)
        setLocating(false)
        const controller = new AbortController()
        addressRequest.current = controller
        setAddressLoading(true)
        void reverseAddress(point, controller.signal, false)
          .then((address) => {
            if (!controller.signal.aborted) {
              setNearbyAddress(
                address.address || `${address.locality}, ${address.city}`
              )
              nearbyTerms.current =
                address.searchLocation ||
                [address.city, address.locality, address.pinCode]
                  .filter(Boolean)
                  .join(",")
              void load(
                {
                  ...currentFilters.current.form,
                  location: nearbyTerms.current,
                },
                point,
                currentFilters.current.radius
              )
            }
          })
          .catch(() => {
            if (!controller.signal.aborted) setAddressUnavailable(true)
          })
          .finally(() => {
            if (!controller.signal.aborted) setAddressLoading(false)
          })
        scrollToRooms()
      },
      (failure) => {
        if (generation !== locationGeneration.current) return
        setError(
          failure.code === 1
            ? "Location permission blocked. Allow location for this site and turn on device location."
            : failure.code === 3
              ? "Location request timed out. Check device location and try again."
              : "Current location is unavailable. Turn on device location services and try again."
        )
        setLocating(false)
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    )
  }
  function changeRadius(value: string) {
    setRadius(value)
    if (coordinates)
      void load({ ...form, location: nearbyTerms.current }, coordinates, value)
  }
  async function toggleSaved(id: number) {
    if (!account.user) {
      router.push("/account")
      return
    }
    const save = !saved.includes(id)
    try {
      await setSaved(id, save)
      setSavedState((previous) =>
        save ? [...previous, id] : previous.filter((value) => value !== id)
      )
    } catch {
      setError("Unable to update saved rooms. Please try again.")
    }
  }

  return {
    ...account,
    form,
    setForm,
    changeLocation,
    nearbyAddress,
    addressLoading,
    addressUnavailable,
    rooms: showSaved ? rooms.filter((room) => saved.includes(room.id)) : rooms,
    hasLocation,
    searchedLocation,
    saved,
    showSaved,
    selected,
    setSelected,
    error: error || account.error,
    loading,
    locating,
    radius,
    nearby: !!coordinates,
    search,
    reset,
    favourites,
    nearbySearch,
    changeRadius,
    toggleSaved,
    clearAccount: () => {
      account.setUser(null)
      setSavedState([])
      setSelected(null)
      reset()
    },
  }
}
