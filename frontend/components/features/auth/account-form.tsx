"use client"

import { useT } from "@/components/shared/app-preferences"

import { useLoadingProgress } from "@/components/shared/loading-progress"
import Link from "next/link"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Eye, EyeOff } from "lucide-react"
import { usePreferences } from "@/components/shared/app-preferences"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import "@/app/admin/admin.css"
import {
  AdminLogin,
  type AdminChallenge,
} from "@/components/features/admin/admin-login"
import { ApiError } from "@/lib/api"
import { adminApi } from "@/lib/admin/admin-api"
import { login, signup, currentUser } from "@/lib/auth/auth-api"

import { OtpPanel } from "./otp-panel"
import { authDestination } from "@/lib/auth/redirect"
import { GoogleSignIn } from "./google-sign-in"
export default function AccountForm() {
  const t = useT()

  const router = useRouter()
  const { notify } = usePreferences()
  const [adminChallenge, setAdminChallenge] = useState<AdminChallenge | null>(
    null
  )
  const [showPassword, setShowPassword] = useState(false)
  const [register, setRegister] = useState(false)
  const [challenge, setChallenge] = useState("")
  const [mobile, setMobile] = useState("")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [suspended, setSuspended] = useState(false)
  const [busy, setBusy] = useState(false)
  useLoadingProgress(busy, register ? "Creating your account…" : "Signing in…")
  useEffect(() => {
    router.prefetch("/")
  }, [router])
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError("")
    setSuspended(false)
    if (register && !name.trim()) {
      setError(t("Please enter your name."))
      return
    }
    if (
      password.length < 10 ||
      new TextEncoder().encode(password).length > 72
    ) {
      setError(
        t("Use at least 10 characters, up to 72 bytes, for your password.")
      )
      return
    }
    setBusy(true)
    try {
      if (register) {
        const result = await signup(name, email, password, mobile)
        setChallenge(result.challenge)
        setBusy(false)
        return
      } else {
        await login(email, password)
        const user = await currentUser()
        if (
          user?.roles.some((role) => role === "ADMIN" || role === "SUPER_ADMIN")
        ) {
          setAdminChallenge(
            await adminApi<AdminChallenge>("/auth/login", {
              email: email.trim(),
              password,
            })
          )
          setBusy(false)
          return
        }
      }
      notify(
        register
          ? t("Account created. You are now signed in.")
          : t("Signed in successfully.")
      )
      router.replace(authDestination(window.location.search))
    } catch (error) {
      setSuspended(
        error instanceof ApiError &&
          error.status === 403 &&
          /account is suspended/i.test(error.message)
      )
      setError(
        error instanceof Error
          ? error.message
          : "Unable to continue. Please try again."
      )
      setBusy(false)
    }
  }
  function changeMode(value: boolean) {
    setRegister(value)
    setSuspended(false)
    setError("")
  }
  if (challenge)
    return (
      <main className="min-h-screen">
        <WorkspaceHeader />
        <Card className="mx-4 my-8 max-w-md p-6 sm:mx-auto">
          <h1 className="text-2xl font-bold">{t("Verify your email")}</h1>
          <OtpPanel
            email={email.trim()}
            challenge={challenge}
            purpose="REGISTER"
            onVerified={async () => {
              await login(email, password)
              setPassword("")
              notify(t("Email verified. You are now signed in."))
              router.replace(authDestination(window.location.search))
            }}
            onResend={async () => {
              const result = await signup(name, email, password, mobile)
              setChallenge(result.challenge)
            }}
          />
          <Button
            className="mt-4"
            variant="link"
            onClick={() => {
              setChallenge("")
              setPassword("")
            }}
          >
            {t("Back to login")}
          </Button>
        </Card>
      </main>
    )
  if (adminChallenge) return <AdminLogin initialChallenge={adminChallenge} />
  return (
    <main className="min-h-screen">
      <WorkspaceHeader />
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-6 sm:gap-10 sm:px-6 sm:py-10 lg:grid-cols-2 lg:gap-20 lg:py-20">
        <section>
          <p className="mb-4 text-xs font-bold tracking-wider text-primary">
            {t("ONE ACCOUNT, MORE POSSIBILITIES")}
          </p>
          <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl lg:text-5xl">
            {t("Find a room.")}
            <br />
            <span className="text-primary/70">{t("Or list your own.")}</span>
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground">
            {t(
              "One account for finding a room and listing your own. Your rooms are always available from your profile."
            )}
          </p>
        </section>
        <Card className="p-6 sm:p-8">
          <div className="mb-6 flex gap-4 border-b border-border">
            <Button
              variant="ghost"
              className="rounded-none border-b-2 px-1 data-[active=false]:border-transparent data-[active=true]:border-primary data-[active=true]:text-primary"
              data-active={!register}
              aria-pressed={!register}
              disabled={busy}
              onClick={() => changeMode(false)}
            >
              {t("Log in")}
            </Button>
            <Button
              variant="ghost"
              className="rounded-none border-b-2 px-1 data-[active=false]:border-transparent data-[active=true]:border-primary data-[active=true]:text-primary"
              data-active={register}
              aria-pressed={register}
              disabled={busy}
              onClick={() => changeMode(true)}
            >
              {t("Sign up")}
            </Button>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">
            {register ? t("Create your account") : t("Welcome back")}
          </h2>
          <GoogleSignIn
            onSuccess={(user) => {
              notify(t("Signed in successfully."))
              router.replace(
                authDestination(
                  window.location.search,
                  user.profileComplete !== false
                )
              )
            }}
          />
          <form onSubmit={submit} className="mt-6 grid gap-5">
            {register && (
              <Field id="account-name" label={t("Full name")}>
                <Input
                  id="account-name"
                  className="h-12 text-base"
                  required
                  maxLength={100}
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={busy}
                />
              </Field>
            )}
            {register && (
              <Field id="account-mobile" label={t("Mobile number")}>
                <Input
                  id="account-mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                  disabled={busy}
                />
              </Field>
            )}
            <Field id="account-email" label={t("Email address")}>
              <Input
                id="account-email"
                className="h-12 text-base"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={busy}
              />
            </Field>
            <Field id="account-password" label={t("Password")}>
              <div className="relative">
                <Input
                  id="account-password"
                  className="h-12 pr-12 text-base"
                  type={showPassword ? "text" : "password"}
                  minLength={10}
                  maxLength={72}
                  required
                  autoComplete={register ? "new-password" : "current-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={busy}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute top-1 right-1"
                  aria-label={
                    showPassword ? t("Hide password") : t("Show password")
                  }
                  aria-pressed={showPassword}
                  disabled={busy}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="size-5" />
                  ) : (
                    <Eye className="size-5" />
                  )}
                </Button>
              </div>
            </Field>
            {!register && (
              <Link
                href="/forgot-password"
                className="text-right text-sm font-semibold text-primary underline"
              >
                {t("Forgot password?")}
              </Link>
            )}
            {error && <Alert>{error}</Alert>}
            {!register && suspended && (
              <Link
                href="/suspension-appeal"
                className="block text-sm underline"
              >
                Suspended account? View reason or request a review / निलंबन की
                समीक्षा
              </Link>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy
                ? t("Please wait…")
                : register
                  ? t("Create account")
                  : t("Log in")}
              <ArrowRight className="size-4" />
            </Button>
          </form>
          <div className="mt-6 flex flex-wrap items-center justify-center text-sm text-muted-foreground">
            <p>
              {register
                ? t("Already have an account?")
                : t("New to RoomKhojo?")}
            </p>
            <Button
              variant="link"
              size="sm"
              disabled={busy}
              onClick={() => changeMode(!register)}
            >
              {register ? t("Log in") : t("Sign up")}
            </Button>
          </div>
        </Card>
      </div>
    </main>
  )
}
