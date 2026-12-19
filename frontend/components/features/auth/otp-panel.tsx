"use client"
import { useEffect, useState } from "react"
import { api } from "@/lib/api"
import { useT } from "@/components/shared/app-preferences"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Alert } from "@/components/ui/alert"
type Props = {
  email: string
  challenge: string
  purpose: "REGISTER" | "RESET" | "VERIFY"
  onVerified: (data: Record<string, string>) => void | Promise<void>
  onResend: () => Promise<void>
}
export function OtpPanel(props: Props) {
  return <OtpInput key={props.challenge} {...props} />
}
function OtpInput({ email, challenge, purpose, onVerified, onResend }: Props) {
  const t = useT(),
    [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [remaining, setRemaining] = useState(60)
  useEffect(() => {
    const deadline = Date.now() + 60000
    const timer = setInterval(
      () =>
        setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))),
      1000
    )
    return () => clearInterval(timer)
  }, [])
  async function verify(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const response = await api(
        "/auth/verify-otp",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, challenge, code, purpose }),
        },
        purpose === "VERIFY"
      )
      await onVerified(await response.json())
    } catch (ex) {
      setError(ex instanceof Error ? t(ex.message) : t("Please try again."))
    } finally {
      setBusy(false)
    }
  }
  async function resend() {
    setBusy(true)
    setError("")
    try {
      await onResend()
    } catch (ex) {
      setError(ex instanceof Error ? t(ex.message) : t("Please try again."))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mt-5 space-y-4">
      <p className="text-sm break-words">
        {t("Enter the 6-digit code sent to")} <strong>{email}</strong>.{" "}
        {t("Valid for 5 minutes.")}
      </p>
      <form onSubmit={verify} className="space-y-4">
        <Field id="email-otp" label={t("Verification code")}>
          <Input
            id="email-otp"
            value={code}
            onChange={(e) =>
              setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            disabled={busy}
          />
        </Field>
        {error && <Alert>{error}</Alert>}
        <Button
          className="w-full"
          type="submit"
          disabled={busy || code.length !== 6}
        >
          {t(busy ? "Please wait..." : "Verify code")}
        </Button>
      </form>
      <Button
        variant="outline"
        className="w-full"
        disabled={busy || remaining > 0}
        onClick={resend}
      >
        {t("Resend code")}
        {remaining > 0 ? " (" + remaining + "s)" : ""}
      </Button>
    </div>
  )
}
