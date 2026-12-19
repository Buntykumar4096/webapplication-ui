"use client"
import { useState } from "react"
import Link from "next/link"
import { Eye, EyeOff } from "lucide-react"
import { api, setAccessToken } from "@/lib/api"
import { resetAccount } from "@/lib/auth/session"
import { useT } from "@/components/shared/app-preferences"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Alert } from "@/components/ui/alert"
import { OtpPanel } from "./otp-panel"
export default function PasswordRecovery() {
  const t = useT(),
    [email, setEmail] = useState(""),
    [challenge, setChallenge] = useState(""),
    [grant, setGrant] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [show, setShow] = useState(false),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  async function send() {
    const response = await api("/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim() }),
    })
    setChallenge((await response.json()).challenge)
  }
  return (
    <main className="min-h-screen">
      <WorkspaceHeader />
      <Card className="mx-4 my-8 max-w-md p-6 sm:mx-auto">
        <h1 className="text-2xl font-bold">{t("Forgot password?")}</h1>
        {done ? (
          <div className="mt-5 space-y-5">
            <p role="status">
              {t("Password updated. Sign in with your new password.")}
            </p>
            <Button asChild>
              <Link href="/account">{t("Log in")}</Link>
            </Button>
          </div>
        ) : grant ? (
          <form
            className="mt-5 space-y-5"
            onSubmit={async (e) => {
              e.preventDefault()
              setError("")
              if (password !== confirm) {
                setError(t("Passwords do not match."))
                return
              }
              if (new TextEncoder().encode(password).length > 72) {
                setError(
                  t(
                    "Use at least 10 characters, up to 72 bytes, for your password."
                  )
                )
                return
              }
              setBusy(true)
              try {
                await api("/auth/reset-password", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    resetAuthorization: grant,
                    password,
                    confirmPassword: confirm,
                  }),
                })
                setAccessToken(null)
                resetAccount(null, true)
                window.dispatchEvent(new Event("kamrawala-auth-changed"))
                setGrant("")
                setPassword("")
                setConfirm("")
                setDone(true)
              } catch (ex) {
                setError(
                  ex instanceof Error ? t(ex.message) : t("Please try again.")
                )
              } finally {
                setBusy(false)
              }
            }}
          >
            <Field id="new-password" label={t("New password")}>
              <div className="relative">
                <Input
                  id="new-password"
                  className="pr-12"
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={72}
                />
                <Button
                  className="absolute top-0 right-0"
                  variant="ghost"
                  size="icon"
                  aria-label={t(show ? "Hide password" : "Show password")}
                  onClick={() => setShow(!show)}
                >
                  {show ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </Button>
              </div>
            </Field>
            <Field id="confirm-password" label={t("Confirm new password")}>
              <Input
                id="confirm-password"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                minLength={10}
                maxLength={72}
              />
            </Field>
            {error && <Alert>{error}</Alert>}
            <Button type="submit" disabled={busy}>
              {t(busy ? "Please wait..." : "Reset password")}
            </Button>
          </form>
        ) : challenge ? (
          <>
            <p role="status" className="mt-4 text-sm">
              {t(
                "If this account is eligible, an email has been sent. Check your inbox and spam folder."
              )}
            </p>
            <OtpPanel
              email={email.trim()}
              challenge={challenge}
              purpose="RESET"
              onVerified={(data) => {
                setGrant(data.resetAuthorization)
                setError("")
              }}
              onResend={send}
            />
          </>
        ) : (
          <form
            className="mt-5 space-y-5"
            onSubmit={async (e) => {
              e.preventDefault()
              setBusy(true)
              setError("")
              try {
                await send()
              } catch (ex) {
                setError(
                  ex instanceof Error ? t(ex.message) : t("Please try again.")
                )
              } finally {
                setBusy(false)
              }
            }}
          >
            <Field id="recovery-email" label={t("Email address")}>
              <Input
                id="recovery-email"
                type="email"
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={busy}
              />
            </Field>
            {error && <Alert>{error}</Alert>}
            <Button type="submit" disabled={busy}>
              {t(busy ? "Please wait..." : "Send verification code")}
            </Button>
          </form>
        )}
        {!done && (
          <>
            <p className="mt-5 text-sm text-muted-foreground">
              {t(
                "Google-only account? Continue with Google. If your email was never verified, sign in with your current password and verify it from My profile. If you cannot sign in, contact support for an identity review."
              )}
            </p>
            <Link
              href="/account"
              className="mt-4 inline-block text-sm text-primary underline"
            >
              {t("Back to login")}
            </Link>
          </>
        )}
      </Card>
    </main>
  )
}
