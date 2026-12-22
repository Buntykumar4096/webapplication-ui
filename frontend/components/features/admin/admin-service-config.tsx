"use client"

import { useEffect, useState, type FormEvent } from "react"
import { adminApi, AdminError } from "@/lib/admin/admin-api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"

type ConfigRow = Record<string, unknown>
type Config = {
  locations: ConfigRow[]
  services: ConfigRow[]
  capabilities: ConfigRow[]
  packages: ConfigRow[]
}

export function AdminServiceConfig() {
  const [config, setConfig] = useState<Config | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [saving, setSaving] = useState(false)

  async function load() {
    setError("")
    try {
      setConfig(await adminApi<Config>("/config"))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load configuration")
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const stableId = String(form.get("service"))
    setSaving(true)
    setError("")
    setNotice("")
    adminApi("/config/services/" + encodeURIComponent(stableId) + "/publish", {
      status: form.get("status"),
      locationId: Number(form.get("location")),
      pricePaise: Number(form.get("price")) * 100,
      durationDays: form.get("duration")
        ? Number(form.get("duration"))
        : null,
      reason: form.get("reason"),
    })
      .then(() => {
        setNotice("Service configuration published.")
        void load()
      })
      .catch((caught) => {
        setError(caught instanceof AdminError ? caught.message : "Unable to publish configuration")
      })
      .finally(() => setSaving(false))
  }

  if (!config)
    return <p role="status">{error || "Loading service configuration…"}</p>

  const cities = config.locations.filter((row) => row.level === "CITY")

  return (
    <div className="admin-stack">
      {error && <p className="admin-error">{error}</p>}
      {notice && <p className="admin-success">{notice}</p>}

      <section className="admin-card">
        <h2>Publish service configuration</h2>
        <form className="admin-form-grid" onSubmit={submit}>
          <Label>
            Service
            <NativeSelect name="service" required>
              {config.services.map((row) => (
                <option key={String(row.id)} value={String(row.stableId)}>
                  {String(row.name)}
                </option>
              ))}
            </NativeSelect>
          </Label>
          <Label>
            Location
            <NativeSelect name="location" required>
              {cities.map((row) => (
                <option key={String(row.id)} value={String(row.id)}>
                  {String(row.city)}, {String(row.state)}
                </option>
              ))}
            </NativeSelect>
          </Label>
          <Label>
            Status
            <NativeSelect name="status" required defaultValue="COMING_SOON">
              <option value="ACTIVE">Active</option>
              <option value="COMING_SOON">Coming Soon</option>
              <option value="DISABLED">Disabled</option>
              <option value="TEMPORARILY_PAUSED">Temporarily Paused</option>
              <option value="SCHEDULED">Scheduled</option>
            </NativeSelect>
          </Label>
          <Label>
            Price (INR)
            <Input name="price" type="number" min="0" step="1" required defaultValue="499" />
          </Label>
          <Label>
            Duration (days)
            <Input name="duration" type="number" min="1" defaultValue="30" />
          </Label>
          <Label>
            Change reason
            <Input name="reason" maxLength={1000} />
          </Label>
          <Button type="submit" className="admin-primary" disabled={saving}>
            {saving ? "Publishing…" : "Publish configuration"}
          </Button>
        </form>
      </section>

      <section className="admin-card">
        <h2>Configured services</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Type</th>
                <th>Status</th>
                <th>Operational</th>
                <th>Price</th>
              </tr>
            </thead>
            <tbody>
              {config.services.map((row, index) => (
                <tr key={String(row.stableId) + "-" + index}>
                  <td>{String(row.name)}</td>
                  <td>{String(row.serviceType)}</td>
                  <td>{String(row.status)}</td>
                  <td>{row.operationalReady ? "Ready" : "Development required"}</td>
                  <td>{typeof row.pricePaise === "number" ? `₹${Number(row.pricePaise) / 100}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-card">
        <h2>Capability registry</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Capability</th><th>Implemented</th><th>Status</th></tr>
            </thead>
            <tbody>
              {config.capabilities.map((row) => (
                <tr key={String(row.code)}>
                  <td>{String(row.name)}</td>
                  <td>{row.implemented ? "Yes" : "No"}</td>
                  <td>{String(row.operationalStatus)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-card">
        <h2>Subscription packages</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Package</th><th>Version</th><th>Status</th><th>Price</th><th>Validity</th></tr>
            </thead>
            <tbody>
              {config.packages.map((row) => (
                <tr key={String(row.id)}>
                  <td>{String(row.name)}</td>
                  <td>{String(row.version)}</td>
                  <td>{String(row.status)}</td>
                  <td>₹{Number(row.pricePaise) / 100}</td>
                  <td>{String(row.validityDays)} days</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
