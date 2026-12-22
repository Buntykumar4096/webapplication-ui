import { api } from "@/lib/api"

export type HostelPlan = {
  name: string
  pricePaise: number
  validityDays: number
  dailyEquivalentPaise: number
  benefits: string[]
  paymentMode: string
  automaticRenewal: boolean
}

export type HostelStatus = {
  active: boolean
  status: "FREE" | "PREMIUM" | "EXPIRED"
  expiresAt?: string
  remainingDays?: number
  benefits: string[]
}

export type Hostel = {
  id: number
  name: string
  city: string
  locality: string
  listingKind: "HOSTEL" | "PG"
  totalBeds: number
  occupiedBeds: number
  vacantBeds: number
}

export async function hostelPlan(): Promise<HostelPlan> {
  return (await api("/hostel/premium/plan", {}, true)).json()
}

export async function hostelStatus(propertyId: number): Promise<HostelStatus> {
  return (
    await api("/hostel/premium/status/" + propertyId, {}, true)
  ).json()
}

export async function activateHostelPremium(propertyId: number) {
  return (
    await api(
      "/hostel/premium/activate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          activationKey:
            "dev-" + propertyId + "-" + new Date().toISOString().slice(0, 10),
        }),
      },
      true
    )
  ).json()
}

export async function hostelDashboard(): Promise<{ hostels: Hostel[] }> {
  return (await api("/hostel/dashboard", {}, true)).json()
}

export async function ownerHostels(): Promise<Hostel[]> {
  return (await api("/owner/hostels", {}, true)).json()
}

export async function createHostel(body: Record<string, unknown>) {
  return (
    await api(
      "/owner/hostels",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      true
    )
  ).json() as Promise<{ id: number }>
}
