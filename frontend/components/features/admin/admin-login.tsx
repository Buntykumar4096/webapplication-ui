"use client"
import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, ShieldCheck, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { adminApi } from "@/lib/admin/admin-api"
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
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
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
      setError(error instanceof Error ? error.message : "Unable to sign in")
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="admin-login">
      <section className="admin-card">
        <ShieldCheck size={38} />
        <p className="admin-eyebrow">ROOMKHOJO ADMINISTRATION</p>
        <h1>{challenge ? "Authenticator verification" : "Admin sign in"}</h1>
        <p>Restricted access for authorized administrators.</p>
        <form onSubmit={submit}>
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
                  <code className="admin-secret">{challenge.secret}</code>
                </div>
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
