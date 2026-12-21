import { api } from "@/lib/api"
import type { Coordinates, Room, RoomSearch } from "@/types"

export async function reverseAddress(
  coordinates: Coordinates,
  signal?: AbortSignal,
  authenticated = true
): Promise<{
  city: string
  locality: string
  address: string
  pinCode?: string
  searchLocation?: string
}> {
  const params = new URLSearchParams({
    lat: String(coordinates.latitude),
    lon: String(coordinates.longitude),
  })
  return (
    await api(`/locations/reverse?${params}`, { signal }, authenticated)
  ).json()
}

export async function searchRooms(
  search: RoomSearch,
  coordinates?: Coordinates,
  radius = "all",
  signal?: AbortSignal
): Promise<Room[]> {
  const params = new URLSearchParams({ size: "100" })
  if (search.location.trim()) params.set("location", search.location.trim())
  if (search.budget)
    params.set("maxRentPaise", String(Math.round(Number(search.budget) * 100)))
  if (search.type) params.set("type", search.type)
  if (search.tenant) params.set("tenant", search.tenant)
  if (search.availability) params.set("availability", search.availability)
  if (
    ["DATE", "UPCOMING"].includes(search.availability || "") &&
    search.moveInDate
  )
    params.set("moveInDate", search.moveInDate)
  if (coordinates) {
    params.set("lat", String(coordinates.latitude))
    params.set("lon", String(coordinates.longitude))
    if (radius !== "all") params.set("radiusKm", radius)
  }
  return (await api(`/properties?${params}`, { signal })).json()
}
export async function ownerRooms(): Promise<Room[]> {
  return (await api("/owner/properties", {}, true)).json()
}
export async function setRoomAvailable(id: number, available: boolean) {
  await api(
    `/owner/properties/${id}/availability`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ available }),
    },
    true
  )
}
export async function deleteRoom(id: number) {
  await api(`/owner/properties/${id}`, { method: "DELETE" }, true)
}
export async function savedRooms(signal?: AbortSignal): Promise<Room[]> {
  return (await api("/tenant/saved-room-details", { signal }, true)).json()
}
export async function savedIds(): Promise<number[]> {
  return (await api("/tenant/saved-properties", {}, true)).json()
}
export async function setSaved(id: number, save: boolean) {
  await api(
    `/tenant/saved-properties/${id}`,
    { method: save ? "PUT" : "DELETE" },
    true
  )
}
export async function ownerContact(id: number): Promise<string> {
  return (await (await api(`/contact/${id}`, {}, true)).json()).phone
}
export async function createRoom(body: FormData) {
  return (
    await api("/owner/properties", { method: "POST", body }, true)
  ).json() as Promise<{ id: number }>
}

export async function updateRoomAvailability(
  id: number,
  availability: import("@/types").RoomAvailability
) {
  await api(
    `/owner/properties/${id}/availability`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ availability }),
    },
    true
  )
}
