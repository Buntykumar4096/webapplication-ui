"use client"

import { useState } from "react"
import Link from "next/link"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { Alert } from "@/components/ui/alert"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useT } from "@/components/shared/app-preferences"
import { api } from "@/lib/api"

export default function FeedbackForm() {
  const account = useCurrentUser()
  const t = useT()
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [sent, setSent] = useState(false)
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError("")
    if (message.trim().length < 5) {
      setError(t("Write at least 5 characters."))
      return
    }
    setBusy(true)
    try {
      await api(
        "/feedback",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: message.trim() }),
        },
        true
      )
      setSent(true)
      setMessage("")
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to complete the request. Please try again."
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="min-h-screen">
      <WorkspaceHeader />
      <Card className="mx-auto my-8 max-w-xl p-6">
        <h1 className="text-2xl font-bold">{t("Feedback")}</h1>
        <p className="mt-2 text-muted-foreground">
          {t("Share your experience or report a problem.")}
        </p>
        {account.loading ? (
          <p role="status" className="mt-6">
            {t("Please wait…")}
          </p>
        ) : account.error ? (
          <Alert className="mt-6">{account.error}</Alert>
        ) : !account.user ? (
          <p className="mt-6">
            {t("Please log in to send feedback.")}{" "}
            <Link href="/account" className="text-primary underline">
              {t("Log in")}
            </Link>
          </p>
        ) : (
          <form onSubmit={submit} className="mt-6 grid gap-5">
            <Field id="feedback-message" label={t("Feedback message")}>
              <Textarea
                id="feedback-message"
                required
                minLength={5}
                maxLength={2000}
                rows={6}
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value)
                  setSent(false)
                }}
                disabled={busy}
              />
              <span className="text-right text-xs text-muted-foreground">
                {message.length} / 2000
              </span>
            </Field>
            {error && <Alert>{t(error)}</Alert>}
            {sent && (
              <p role="status" className="text-success">
                {t("Thank you! Your feedback has been sent.")}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {t(busy ? "Sending…" : "Send feedback")}
            </Button>
          </form>
        )}
      </Card>
    </main>
  )
}
