"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import {
  Building2,
  Check,
  Crown,
  Plus,
  ShieldCheck,
} from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import {
  activateHostelPremium,
  createHostel,
  hostelDashboard,
  hostelPlan,
  type Hostel,
  type HostelPlan,
  type HostelStatus,
} from "@/lib/hostel-api"
import { ApiError, api } from "@/lib/api"

export function HostelDashboard() {
  const [hostels, setHostels] = useState<Hostel[]>([])
  const [statuses, setStatuses] = useState<Record<number, HostelStatus>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    const active = true
    hostelDashboard()
      .then(async (value) => {
        if (!active) return
        setHostels(value.hostels)
        const entries = await Promise.all(
          value.hostels.map(async (hostel) => [
            hostel.id,
            await api(
              "/hostel/premium/status/" + hostel.id,
              {},
              true
            ).then((response) => response.json() as Promise<HostelStatus>),
          ] as const)
        )
        if (active)
          setStatuses(Object.fromEntries(entries) as Record<number, HostelStatus>)
      })
      .catch((caught) => {
        if (active)
          setError(caught instanceof Error ? caught.message : "Unable to load")
      })
      .finally(() => active && setLoading(false))
    return () => {
      /* effect cancellation */
    }
  }, [])

  if (loading) return <p role="status">Loading hostel dashboard…</p>

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-primary">Hostel owner</p>
          <h1 className="text-3xl font-bold">Owner Dashboard</h1>
        </div>
        <Button asChild>
          <Link href="/list-hostel">
            <Plus className="size-4" />
            Add Hostel or PG
          </Link>
        </Button>
      </div>
      {error && <Alert>{error}</Alert>}
      {!hostels.length ? (
        <Card className="grid place-items-center p-8 text-center">
          <Building2 className="mb-3 size-10 text-primary" />
          <h2 className="text-xl font-bold">No hostel listing yet</h2>
          <p className="text-muted-foreground">
            Add one hostel or PG with room types and bed inventory.
          </p>
          <Button asChild className="mt-4">
            <Link href="/list-hostel">Create listing</Link>
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {hostels.map((hostel) => {
            const status = statuses[hostel.id]
            const occupancy =
              hostel.totalBeds > 0
                ? Math.round(
                    (hostel.occupiedBeds / hostel.totalBeds) * 100
                  )
                : 0
            return (
              <Card className="space-y-5 p-5" key={hostel.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      {hostel.listingKind} · {hostel.city}
                    </p>
                    <h2 className="text-xl font-bold">{hostel.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {hostel.locality}
                    </p>
                  </div>
                  <span
                    className={
                      status?.active
                        ? "rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground"
                        : "rounded-full bg-muted px-3 py-1 text-xs font-bold"
                    }
                  >
                    {status?.active ? "Premium" : "Free"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-muted p-3">
                    <strong className="block text-xl">{hostel.totalBeds}</strong>
                    <span className="text-xs text-muted-foreground">Beds</span>
                  </div>
                  <div className="rounded-xl bg-muted p-3">
                    <strong className="block text-xl">{hostel.occupiedBeds}</strong>
                    <span className="text-xs text-muted-foreground">Occupied</span>
                  </div>
                  <div className="rounded-xl bg-muted p-3">
                    <strong className="block text-xl">{hostel.vacantBeds}</strong>
                    <span className="text-xs text-muted-foreground">Vacant</span>
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>Occupancy</span>
                    <strong>{occupancy}%</strong>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: occupancy + "%" }}
                    />
                  </div>
                </div>
                {!status?.active && (
                  <Button asChild variant="outline" className="w-full">
                    <Link href={"/hostel-premium?property=" + hostel.id}>
                      <Crown className="size-4" />
                      Upgrade to Premium
                    </Link>
                  </Button>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </main>
  )
}

export function HostelPremiumScreen() {
  const [plan, setPlan] = useState<HostelPlan | null>(null)
  const [hostels, setHostels] = useState<Hostel[]>([])
  const [selected, setSelected] = useState("")
  const [status, setStatus] = useState<HostelStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    Promise.all([hostelPlan(), hostelDashboard()])
      .then(async ([nextPlan, dashboard]) => {
        setPlan(nextPlan)
        setHostels(dashboard.hostels)
        const property = new URLSearchParams(window.location.search).get("property")
        const initial = property && dashboard.hostels.some((h) => String(h.id) === property)
          ? property
          : dashboard.hostels[0] ? String(dashboard.hostels[0].id) : ""
        setSelected(initial)
        if (initial) setStatus(await api("/hostel/premium/status/" + initial, {}, true).then((r) => r.json()))
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load"))
  }, [])

  async function activate() {
    if (!selected) {
      setError("Create and select a hostel or PG first.")
      return
    }
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const next = await activateHostelPremium(Number(selected))
      setStatus(next)
      setNotice("Development simulated activation completed.")
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Activation failed")
    } finally {
      setBusy(false)
    }
  }

  if (!plan) return <p role="status">{error || "Loading Hostel Premium…"}</p>
  const daily = plan.pricePaise / plan.validityDays / 100
  const canSimulatePayment = plan.paymentMode === "SIMULATED_DEVELOPMENT_ONLY"

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
        <p className="font-semibold">Hostel Premium</p>
        <h1 className="mt-2 max-w-xl text-3xl font-bold sm:text-5xl">
          Empty Beds? Find More Students.
        </h1>
        <p className="mt-3 max-w-xl text-sm opacity-90 sm:text-base">
          Promote your hostel and reach matching accommodation seekers for an entire month.
        </p>
        <div className="mt-6 flex items-end gap-2">
          <strong className="text-4xl">₹{plan.pricePaise / 100}</strong>
          <span className="pb-1">for {plan.validityDays} days</span>
        </div>
        <p className="mt-1 text-sm opacity-90">₹{daily.toFixed(2)} per day</p>
      </div>
      {error && <Alert>{error}</Alert>}
      {notice && <Alert className="border-primary">{notice}</Alert>}

      <div className="grid gap-6 md:grid-cols-[1fr_340px]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-xl font-bold">What is included</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {plan.benefits.map((benefit) => (
              <p className="flex items-start gap-2" key={benefit}>
                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                {benefit.replaceAll("_", " ")}
              </p>
            ))}
          </div>
          <div className="mt-6 rounded-xl border p-4 text-sm">
            <ShieldCheck className="mb-2 size-5 text-primary" />
            Premium status is a paid listing service, not a physical verification badge.
          </div>
        </Card>
        <Card className="h-fit p-5 sm:p-6">
          <h2 className="text-xl font-bold">Activate Premium</h2>
          {hostels.length ? (
            <Field id="premium-hostel" label="Select hostel or PG" className="mt-4">
              <NativeSelect
                id="premium-hostel"
                value={selected}
                onChange={(event) => {
                  setSelected(event.target.value)
                  const id = event.target.value
                  if (id)
                    api("/hostel/premium/status/" + id, {}, true)
                      .then((response) => response.json())
                      .then(setStatus)
                      .catch((caught) => setError(caught.message))
                }}
              >
                {hostels.map((hostel) => (
                  <option key={hostel.id} value={hostel.id}>
                    {hostel.name} — {hostel.city}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Create a hostel or PG listing before activating Premium.
            </p>
          )}
          {status?.active && (
            <p className="mt-4 rounded-xl bg-muted p-3 text-sm">
              Active for {status.remainingDays ?? 0} more days
            </p>
          )}
          {hostels.length ? (
            <Button
              className="mt-4 w-full"
              disabled={busy || status?.active || !canSimulatePayment}
              onClick={() => void activate()}
            >
              {status?.active
                ? "Premium active"
                : busy
                  ? "Activating…"
                  : canSimulatePayment
                    ? "Activate simulated Premium"
                    : "Activation unavailable"}
            </Button>
          ) : (
            <Button asChild className="mt-4 w-full">
              <Link href="/list-hostel">Add Hostel or PG</Link>
            </Button>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            {canSimulatePayment
              ? "Development simulation only. No real payment is collected and no automatic renewal occurs."
              : "Premium activation is disabled until a production payment flow is configured. No payment was collected."}
          </p>
        </Card>
      </div>
    </main>
  )
}

export function ListHostelScreen() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [created, setCreated] = useState<number | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError("")
    const form = new FormData(event.currentTarget)
    try {
      const result = await createHostel({
        name: form.get("name"),
        listingKind: form.get("listingKind"),
        category: form.get("category"),
        description: form.get("description"),
        city: form.get("city"),
        locality: form.get("locality"),
        address: form.get("address"),
        pinCode: form.get("pinCode"),
        latitude: null,
        longitude: null,
        locationShared: false,
        rules: form.get("rules"),
        entryTime: form.get("entryTime") || null,
        exitTime: form.get("exitTime") || null,
        securityDepositPaise: Number(form.get("deposit") || 0) * 100,
        admissionFeePaise: Number(form.get("admission") || 0) * 100,
        nearbyColleges: form.get("colleges"),
        nearbyCoaching: form.get("coaching"),
        nearbyLandmarks: form.get("landmarks"),
        facilities: form.getAll("facilities"),
        roomTypes: [
          {
            name: form.get("roomType"),
            monthlyRentPaise: Number(form.get("rent") || 0) * 100,
            totalRooms: Number(form.get("rooms") || 0),
            totalBeds: Number(form.get("beds") || 0),
            occupiedBeds: Number(form.get("occupied") || 0),
            acType: form.get("ac"),
            bathroomType: form.get("bathroom"),
            foodIncluded: form.get("food") === "on",
            description: form.get("roomDescription"),
          },
        ],
      })
      setCreated(result.id)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create listing")
    } finally {
      setBusy(false)
    }
  }

  if (created)
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <Card className="p-6 text-center">
          <Building2 className="mx-auto size-10 text-primary" />
          <h1 className="mt-3 text-2xl font-bold">Hostel listing created</h1>
          <p className="mt-2 text-muted-foreground">
            Your first room inventory has been saved.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link href="/hostel-dashboard">Open dashboard</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={"/hostel-premium?property=" + created}>Upgrade to Premium</Link>
            </Button>
          </div>
        </Card>
      </main>
    )

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">List your Hostel or PG</h1>
      <p className="mt-2 text-muted-foreground">
        Create one listing with room types and bed inventory.
      </p>
      {error && <Alert className="mt-4">{error}</Alert>}
      <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <Field id="name" label="Hostel or PG name">
          <Input id="name" name="name" required maxLength={100} />
        </Field>
        <Field id="listingKind" label="Property type">
          <NativeSelect id="listingKind" name="listingKind" required>
            <option value="HOSTEL">Hostel</option>
            <option value="PG">PG</option>
          </NativeSelect>
        </Field>
        <Field id="category" label="Category">
          <NativeSelect id="category" name="category" required>
            <option value="BOYS">Boys</option>
            <option value="GIRLS">Girls</option>
            <option value="COED">Co-ed</option>
          </NativeSelect>
        </Field>
        <Field id="city" label="City">
          <Input id="city" name="city" required maxLength={100} />
        </Field>
        <Field id="locality" label="Locality">
          <Input id="locality" name="locality" required maxLength={100} />
        </Field>
        <Field id="pinCode" label="PIN code">
          <Input id="pinCode" name="pinCode" pattern="[1-9][0-9]{5}" />
        </Field>
        <Field id="address" label="Address" className="sm:col-span-2">
          <Textarea id="address" name="address" rows={2} />
        </Field>
        <Field id="roomType" label="Room sharing type">
          <NativeSelect id="roomType" name="roomType" required>
            <option>Single Sharing</option>
            <option>Double Sharing</option>
            <option>Triple Sharing</option>
            <option>Four Sharing</option>
            <option>Dormitory</option>
          </NativeSelect>
        </Field>
        <Field id="rent" label="Monthly rent per bed (₹)">
          <Input id="rent" name="rent" type="number" min="1" required />
        </Field>
        <Field id="rooms" label="Total rooms">
          <Input id="rooms" name="rooms" type="number" min="0" required />
        </Field>
        <Field id="beds" label="Total beds">
          <Input id="beds" name="beds" type="number" min="1" required />
        </Field>
        <Field id="occupied" label="Occupied beds">
          <Input id="occupied" name="occupied" type="number" min="0" defaultValue="0" required />
        </Field>
        <Field id="ac" label="AC">
          <NativeSelect id="ac" name="ac" required>
            <option value="NON_AC">Non-AC</option>
            <option value="AC">AC</option>
          </NativeSelect>
        </Field>
        <Field id="bathroom" label="Bathroom">
          <NativeSelect id="bathroom" name="bathroom" required>
            <option value="COMMON">Common</option>
            <option value="ATTACHED">Attached</option>
          </NativeSelect>
        </Field>
        <Field id="deposit" label="Security deposit (₹)">
          <Input id="deposit" name="deposit" type="number" min="0" defaultValue="0" />
        </Field>
        <Field id="admission" label="Admission fee (₹)">
          <Input id="admission" name="admission" type="number" min="0" defaultValue="0" />
        </Field>
        <Field id="roomDescription" label="Room description" className="sm:col-span-2">
          <Textarea id="roomDescription" name="roomDescription" rows={2} />
        </Field>
        <fieldset className="grid gap-2 rounded-xl border p-3 sm:col-span-2">
          <legend className="px-1 text-sm font-semibold">Facilities</legend>
          {[
            ["wifi", "Wi-Fi"],
            ["food_mess", "Food/Mess"],
            ["ro_water", "RO Drinking Water"],
            ["cctv", "CCTV"],
            ["power_backup", "Power Backup"],
            ["laundry", "Laundry"],
            ["parking", "Parking"],
          ].map(([value, label]) => (
            <div className="inline-flex items-center gap-2" key={value}>
              <Checkbox
                id={"facility-" + value}
                name="facilities"
                value={value}
                aria-label={label}
              />
              <span>{label}</span>
            </div>
          ))}
        </fieldset>
        <Button type="submit" className="sm:col-span-2" disabled={busy}>
          {busy ? "Creating…" : "Create Hostel or PG listing"}
        </Button>
      </form>
    </main>
  )
}
