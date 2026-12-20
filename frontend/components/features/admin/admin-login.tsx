"use client"
import { useLoadingProgress } from "@/components/shared/loading-progress"
import { useState, useEffect, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, ShieldCheck, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { adminApi, AdminError } from "@/lib/admin/admin-api"
export type AdminChallenge = {
  challenge: string
  enrollmentRequired: boolean
  secret?: string
}
export function AdminLogin({
  initialChallenge = null,
}: {
  initialChallenge?: AdminChallenge | null
}) {
  const router = useRouter()
  const [challenge, setChallenge] = useState<{
    challenge: string
    enrollmentRequired: boolean
    secret?: string
  } | null>(initialChallenge)
  const [error, setError] = useState("")
  const [remaining, setRemaining] = useState<number | null>(null)
  useEffect(() => {
    if (!challenge) return
    let expires: number
    try {
      expires =
        JSON.parse(
          atob(
            challenge.challenge
              .split(".")[1]
              .replaceAll("-", "+")
              .replaceAll("_", "/")
          )
        ).exp * 1000
    } catch {
      return
    }
    const update = () => {
      const seconds = Math.max(0, Math.ceil((expires - Date.now()) / 1000))
      setRemaining(seconds)
      if (seconds === 0) {
        setChallenge(null)
        setError(
          "Sign-in setup expired. Enter your email and password again. For first-time setup, use the new authenticator key shown after signing in."
        )
      }
    }
    const timer = window.setInterval(update, 1000)
    queueMicrotask(update)
    return () => window.clearInterval(timer)
  }, [challenge])
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  useLoadingProgress(busy, "Signing in…")
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError("")
    const fields = new FormData(event.currentTarget)
    try {
      if (challenge) {
        await adminApi("/auth/verify", {
          challenge: challenge.challenge,
          code: fields.get("code"),
        })
        router.replace("/admin/dashboard")
      } else
        setChallenge(
          await adminApi("/auth/login", {
            email: fields.get("email"),
            password: fields.get("password"),
          })
        )
    } catch (error) {
      if (
        error instanceof AdminError &&
        error.status === 401 &&
        /challenge.*expired|challenge.*invalid/i.test(error.message)
      ) {
        setChallenge(null)
        setError(
          "Sign-in setup expired. Enter your email and password again. For first-time setup, replace the old authenticator entry with the new setup key."
        )
      } else
        setError(error instanceof Error ? error.message : "Unable to sign in")
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="admin-login">
      <section className="admin-card">
        <ShieldCheck size={38} />
        <p className="admin-eyebrow">KAMRAWALA ADMINISTRATION</p>
        <h1>{challenge ? "Authenticator verification" : "Admin sign in"}</h1>
        <p>Restricted access for authorized administrators.</p>
        <form key={challenge ? "mfa" : "password"} onSubmit={submit}>
          {!challenge ? (
            <>
              <Label>
                Email address
                <Input
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  maxLength={254}
                />
              </Label>
              <Label>
                Password
                <span className="admin-password">
                  <Input
                    name="password"
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    required
                  />
                  <Button
                    type="button"
                    aria-label={show ? "Hide password" : "Show password"}
                    onClick={() => setShow(!show)}
                  >
                    {show ? <EyeOff /> : <Eye />}
                  </Button>
                </span>
              </Label>
            </>
          ) : (
            <>
              {challenge.enrollmentRequired && (
                <div className="admin-notice">
                  <strong>Set up your authenticator</strong>
                  <p>
                    Add a time-based account in Google Authenticator, Microsoft
                    Authenticator or another TOTP app using this key. Keep the
                    key private.
                  </p>
                  <p>
                    Choose a time-based account in your authenticator. If you
                    sign in again before setup is complete, use the new key
                    shown here.
                  </p>
                  <code className="admin-secret">{challenge.secret}</code>
                </div>
              )}
              {remaining !== null && (
                <p role="timer">
                  Time remaining: {Math.floor(remaining / 60)}:
                  {String(remaining % 60).padStart(2, "0")}
                </p>
              )}
              <Label>
                6-digit authenticator code
                <Input
                  name="code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoComplete="one-time-code"
                  required
                  autoFocus
                />
              </Label>
            </>
          )}
          {error && (
            <p className="admin-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" className="admin-primary" disabled={busy}>
            {busy
              ? "Verifying…"
              : challenge
                ? "Verify and sign in"
                : "Continue"}
            <ArrowRight size={18} />
          </Button>
          {challenge && (
            <Button
              type="button"
              onClick={() => {
                setChallenge(null)
                setError("")
              }}
            >
              Back to password
            </Button>
          )}
        </form>
      </section>
    </main>
  )
}
