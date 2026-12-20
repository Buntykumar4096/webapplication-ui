import type { Room, RoomAvailability } from "@/types"
export const defaultAvailability: RoomAvailability = {
  status: "AVAILABLE_NOW",
  expectedDate: null,
  advanceEnquiries: true,
  advanceVisits: false,
  occupantConsent: false,
  remarks: "",
}
export function indiaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}
export function roomAvailability(room: Room): RoomAvailability {
  return (
    room.availability || {
      ...defaultAvailability,
      status: room.status === "BOOKED" ? "OCCUPIED" : "AVAILABLE_NOW",
    }
  )
}
export function expectedDateLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value + "T00:00:00+05:30"))
}
export function availabilityLabel(room: Room) {
  const a = roomAvailability(room)
  return a.status === "UPCOMING_VACANCY"
    ? a.confirmationPending ||
      (!!a.expectedDate && a.expectedDate <= indiaToday())
      ? "Availability Confirmation Pending"
      : "Upcoming Vacancy"
    : a.status === "OCCUPIED"
      ? "Occupied"
      : "Available Now"
}
export function acceptsEnquiries(room: Room) {
  const a = roomAvailability(room)
  return (
    a.status === "AVAILABLE_NOW" ||
    (a.status === "UPCOMING_VACANCY" && a.advanceEnquiries)
  )
}
export function availabilityPayload(a: RoomAvailability) {
  return {
    ...a,
    expectedDate: a.status === "UPCOMING_VACANCY" ? a.expectedDate : null,
    advanceVisits: a.status === "UPCOMING_VACANCY" && a.advanceVisits,
    occupantConsent: a.status === "UPCOMING_VACANCY" && a.occupantConsent,
  }
}
