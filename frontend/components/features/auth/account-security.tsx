"use client"
import { useState } from "react"
import { ShieldCheck, ShieldAlert, Settings2, ChevronUp } from "lucide-react"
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
    <Card className="my-5 px-3 py-2 sm:px-4">
      <div className="flex min-h-11 items-center gap-3">
        {user.emailVerified ? (
          <ShieldCheck
            className="size-5 shrink-0 text-primary"
            aria-hidden="true"
          />
        ) : (
          <ShieldAlert
            className="size-5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
        )}
        <h2 className="sr-only text-sm font-semibold sm:not-sr-only">
          {t("Account security")}
        </h2>
        <span
          className={
            "min-w-0 flex-1 text-sm " +
            (user.emailVerified
              ? "text-primary"
              : "text-amber-700 dark:text-amber-300")
          }
        >
          {t(user.emailVerified ? "Email verified" : "Email not verified")}
        </span>
        {user.passwordLogin !== false &&
          (!user.emailVerified || !user.googleLinked) && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={t("Manage email and sign-in")}
              title={t("Manage email and sign-in")}
              aria-expanded={open}
              aria-controls="account-security-settings"
              className="h-10 shrink-0 gap-2 px-2"
              onClick={() => setOpen(!open)}
            >
              {open ? (
                <ChevronUp className="size-5" aria-hidden="true" />
              ) : (
                <Settings2 className="size-5" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {t("Manage email and sign-in")}
              </span>
            </Button>
          )}
      </div>
      {open && (
        <div
          id="account-security-settings"
          className="mt-3 space-y-4 border-t border-border pt-4"
        >
          {user.mobile && (
            <p className="text-sm text-muted-foreground">
              {t("Mobile number")}: {user.mobile} (
              {t(user.mobileVerified ? "Verified" : "Not verified")})
            </p>
          )}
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
