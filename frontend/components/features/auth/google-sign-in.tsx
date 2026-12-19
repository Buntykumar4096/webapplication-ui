"use client"
import Script from "next/script"
import { useCallback, useEffect, useRef, useState } from "react"
import { api, setAccessToken } from "@/lib/api"
import { resetAccount } from "@/lib/auth/session"
import { useT } from "@/components/shared/app-preferences"
import { Button } from "@/components/ui/button"
import { Alert } from "@/components/ui/alert"
import type { User } from "@/types"
type GoogleClient = {
  initialize: (options: {
    client_id: string
    nonce: string
    auto_select: boolean
    callback: (response: { credential: string }) => void
  }) => void
  renderButton: (element: HTMLElement, options: Record<string, unknown>) => void
  cancel: () => void
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleClient } }
  }
}
export function GoogleSignIn({
  onSuccess,
  linkPassword,
}: {
  onSuccess: (user: User) => void
  linkPassword?: string
}) {
  const t = useT(),
    target = useRef<HTMLDivElement>(null),
    password = useRef(linkPassword),
    success = useRef(onSuccess),
    [ready, setReady] = useState(false),
    [clientId, setClientId] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [generation, setGeneration] = useState(0)
  const linking = linkPassword !== undefined
  useEffect(() => {
    password.current = linkPassword
    success.current = onSuccess
  }, [linkPassword, onSuccess])
  useEffect(() => {
    let active = true
    api("/auth/options")
      .then((r) => r.json())
      .then((data) => {
        if (active) setClientId(data.googleClientId || "")
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  const initialize = useCallback(async () => {
    if (!ready || !clientId || !target.current || !window.google) return
    let active = true
    try {
      const r = await api("/auth/google/challenge", { method: "POST" })
      const { nonce } = await r.json()
      if (!active || !target.current) return
      const google = window.google.accounts.id
      google.initialize({
        client_id: clientId,
        nonce,
        auto_select: false,
        callback: async ({ credential }) => {
          setBusy(true)
          setError("")
          try {
            const r = await api(
              linking ? "/auth/google/link" : "/auth/google",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  credential,
                  ...(linking ? { password: password.current } : {}),
                }),
              },
              linking
            )
            const data = await r.json()
            if (!linking) {
              setAccessToken(data.accessToken)
              resetAccount(data.user, true)
              window.dispatchEvent(new Event("kamrawala-auth-changed"))
            }
            success.current(linking ? data : data.user)
          } catch (ex) {
            setError(
              ex instanceof Error ? t(ex.message) : t("Please try again.")
            )
            setGeneration((v) => v + 1)
          } finally {
            setBusy(false)
          }
        },
      })
      target.current.replaceChildren()
      google.renderButton(target.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        width: Math.min(360, target.current.clientWidth),
        shape: "rectangular",
      })
    } catch (ex) {
      setError(ex instanceof Error ? t(ex.message) : t("Please try again."))
    }
    return () => {
      active = false
    }
  }, [ready, clientId, linking, t])
  useEffect(() => {
    const timer = setTimeout(() => {
      void initialize()
    }, 0)
    return () => clearTimeout(timer)
  }, [initialize, generation])
  return (
    <div className="my-5 min-w-0">
      {clientId && (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onReady={() => setReady(true)}
          onError={() =>
            setError(t("Google sign-in could not load. Please try again."))
          }
        />
      )}
      <div
        ref={target}
        className={busy ? "pointer-events-none opacity-60" : ""}
      />
      {!clientId && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setError(t("Google sign-in is not configured yet."))}
        >
          {t("Continue with Google")}
        </Button>
      )}
      {error && <Alert className="mt-3">{error}</Alert>}
    </div>
  )
}
