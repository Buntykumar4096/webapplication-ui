"use client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { adminApi, type AdminUser } from "@/lib/admin/admin-api"
import { label } from "./admin-display"
export default function Profile({
  me,
  onSaved,
  onError,
}: {
  me: AdminUser
  onSaved: () => void
  onError: (error: unknown) => void
}) {
  const [busy, setBusy] = useState(false)
  return (
    <section className="admin-card admin-profile">
      <h2>Account security</h2>
      {me.mustChangePassword && (
        <p className="admin-notice">
          Change your temporary password before managing the website.
        </p>
      )}
      <p>
        {me.email} · {label(me.role)}
      </p>
      <p>
        Changes require your current password and a fresh authenticator code,
        and sign you out of all sessions.
      </p>
      <form
        onSubmit={async (event) => {
          event.preventDefault()
          const f = new FormData(event.currentTarget)
          if (!window.confirm("Save profile and sign out of all sessions?"))
            return
          setBusy(true)
          try {
            await adminApi("/profile", {
              name: f.get("name"),
              mobile: f.get("mobile"),
              currentPassword: f.get("currentPassword"),
              code: f.get("code"),
              newPassword: f.get("newPassword"),
              resetMfa: f.get("resetMfa") === "on",
            })
            onSaved()
          } catch (error) {
            onError(error)
          } finally {
            setBusy(false)
          }
        }}
      >
        <Label>
          Full name
          <Input name="name" defaultValue={me.name} required maxLength={100} />
        </Label>
        <Label>
          Mobile number
          <Input
            name="mobile"
            type="tel"
            maxLength={30}
            defaultValue={me.mobile}
          />
        </Label>
        <Label>
          Current password
          <Input
            name="currentPassword"
            type="password"
            required
            autoComplete="current-password"
          />
        </Label>
        <Label>
          New password
          <Input
            name="newPassword"
            type="password"
            minLength={10}
            maxLength={72}
            required={me.mustChangePassword}
            autoComplete="new-password"
          />
        </Label>
        <Label>
          Fresh authenticator code
          <Input
            name="code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            required
            autoComplete="one-time-code"
          />
        </Label>
        <Label className="admin-check">
          <Input name="resetMfa" type="checkbox" />
          Reset MFA and enroll a new authenticator at next sign in
        </Label>
        <Button type="submit" className="admin-primary" disabled={busy}>
          {busy ? "Saving…" : "Save securely"}
        </Button>
      </form>
    </section>
  )
}
