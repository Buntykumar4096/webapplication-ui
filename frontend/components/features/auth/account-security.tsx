"use client"
import { useState } from "react"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useT } from "@/components/shared/app-preferences"
import { api } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Alert } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { OtpPanel } from "./otp-panel"
import { GoogleSignIn } from "./google-sign-in"
export function AccountSecurity() {
  const account = useCurrentUser(),
    t = useT(),
    [password, setPassword] = useState(""),
    [challenge, setChallenge] = useState(""),
    [open, setOpen] = useState(false),
    [linking, setLinking] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  const user = account.user
  if (!user) return null
  async function send() {
    setBusy(true)
    setError("")
    try {
      const r = await api(
        "/auth/email-verification",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        },
        true
      )
      setChallenge((await r.json()).challenge)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="my-6 p-5">
      <h2 className="text-lg font-semibold">{t("Account security")}</h2>
      <p className="mt-2 text-sm">
        {t(user.emailVerified ? "Email verified" : "Email not verified")}
      </p>
      {user.mobile && (
        <p className="mt-1 text-sm">
          {t("Mobile number")}: {user.mobile} (
          {t(user.mobileVerified ? "Verified" : "Not verified")})
        </p>
      )}
      {user.passwordLogin !== false &&
        (!user.emailVerified || !user.googleLinked) && (
          <Button
            className="mt-3"
            variant="outline"
            onClick={() => setOpen(!open)}
          >
            {t("Manage email and sign-in")}
          </Button>
        )}
      {open && (
        <div className="mt-4 space-y-4">
          <Field id="security-password" label={t("Current password")}>
            <Input
              id="security-password"
              type="password"
              autoComplete="current-password"
              maxLength={72}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setLinking(false)
              }}
            />
          </Field>
          {!user.emailVerified && !challenge && (
            <Button
              disabled={busy || !password}
              onClick={async () => {
                try {
                  await send()
                } catch (ex) {
                  setError(
                    ex instanceof Error ? t(ex.message) : t("Please try again.")
                  )
                }
              }}
            >
              {t("Verify your email")}
            </Button>
          )}
          {challenge && (
            <OtpPanel
              email={user.email}
              challenge={challenge}
              purpose="VERIFY"
              onResend={send}
              onVerified={() => {
                account.setUser({ ...user, emailVerified: true })
                setChallenge("")
                setPassword("")
                setOpen(false)
              }}
            />
          )}
          {!user.googleLinked && !linking && (
            <Button
              variant="outline"
              disabled={!password}
              onClick={() => setLinking(true)}
            >
              {t("Connect Google")}
            </Button>
          )}
          {linking && (
            <GoogleSignIn
              linkPassword={password}
              onSuccess={(u) => {
                account.setUser(u)
                setPassword("")
                setLinking(false)
                setOpen(false)
              }}
            />
          )}
          {error && <Alert>{error}</Alert>}
        </div>
      )}
    </Card>
  )
}
