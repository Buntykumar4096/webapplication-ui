"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { FeedbackHistory, feedbackCategories } from "./feedback-history"
import { SelectField } from "@/components/ui/select-field"
import { Textarea } from "@/components/ui/textarea"
import { Alert } from "@/components/ui/alert"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useT } from "@/components/shared/app-preferences"
import { api } from "@/lib/api"

export default function FeedbackForm() {
  const account = useCurrentUser()
  const t = useT()
  const [message, setMessage] = useState("")
  const [category, setCategory] = useState("GENERAL_FEEDBACK")
  const [propertyId, setPropertyId] = useState("")
  const [context, setContext] = useState<{
    title: string
    city: string
    locality: string
    ownerName: string
  } | null>(null)
  const [contextError, setContextError] = useState("")
  const [contextLoading, setContextLoading] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const room = new URLSearchParams(window.location.search).get("room")
    if (room && /^[1-9][0-9]*$/.test(room))
      queueMicrotask(() => {
        setPropertyId(room)
        setCategory(
          new URLSearchParams(window.location.search).get("category") ===
            "OWNER_COMPLAINT"
            ? "OWNER_COMPLAINT"
            : "INCORRECT_INFORMATION"
        )
      })
  }, [])
  useEffect(() => {
    if (!propertyId || !account.user) return
    let active = true
    const controller = new AbortController()
    queueMicrotask(() => {
      if (active) {
        setContextLoading(true)
        setContextError("")
      }
    })
    api("/feedback/context/" + propertyId, { signal: controller.signal }, true)
      .then((r) => r.json())
      .then((result) => {
        if (active) setContext(result)
      })
      .catch((error) => {
        if (active)
          setContextError(
            error instanceof Error
              ? error.message
              : "Unable to load room details"
          )
      })
      .finally(() => {
        if (active) setContextLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [propertyId, account.user])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [sent, setSent] = useState(false)
  function generalFeedback() {
    setPropertyId("")
    setContext(null)
    setContextError("")
    setCategory("GENERAL_FEEDBACK")
    window.history.replaceState(null, "", "/feedback")
  }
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
          body: JSON.stringify({
            message: message.trim(),
            category,
            propertyId: propertyId ? Number(propertyId) : null,
          }),
        },
        true
      )
      setSent(true)
      setRevision((v) => v + 1)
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
            <Link
              href={
                "/account?returnTo=" +
                encodeURIComponent(
                  "/feedback" +
                    (propertyId
                      ? "?room=" + propertyId + "&category=" + category
                      : "")
                )
              }
              className="text-primary underline"
            >
              {t("Log in")}
            </Link>
          </p>
        ) : (
          <form onSubmit={submit} className="mt-6 grid gap-5">
            <Field id="feedback-category" label="Category">
              <SelectField
                id="feedback-category"
                value={category}
                onValueChange={setCategory}
                placeholder="Category"
                options={
                  propertyId
                    ? feedbackCategories
                    : feedbackCategories.filter(
                        (c) => c.value === "GENERAL_FEEDBACK"
                      )
                }
              />
            </Field>
            {propertyId ? (
              contextLoading ? (
                <p role="status">{t("Loading room details…")}</p>
              ) : contextError ? (
                <div className="grid gap-3">
                  <Alert>{contextError}</Alert>
                  <Button variant="link" onClick={generalFeedback}>
                    {t("Send general feedback instead")}
                  </Button>
                </div>
              ) : (
                context && (
                  <div className="rounded-lg border border-border bg-muted p-4">
                    <p className="font-semibold">{context.title}</p>
                    <p className="text-sm">
                      {context.locality}, {context.city}
                    </p>
                    <p className="mt-2 text-sm">
                      {t("Owner")}: {context.ownerName}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {t(
                        "This room and its owner are attached to your complaint automatically."
                      )}
                    </p>
                    <Button
                      type="button"
                      variant="link"
                      className="px-0"
                      onClick={generalFeedback}
                    >
                      {t("Send general feedback instead")}
                    </Button>
                  </div>
                )
              )
            ) : (
              <p className="rounded-lg bg-muted p-4 text-sm">
                {t(
                  "To complain about a room or its owner, open the room details and choose Report room or Complain about owner."
                )}{" "}
                <Link href="/" className="font-semibold text-primary underline">
                  {t("Find a room")}
                </Link>
              </p>
            )}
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
            <Button
              type="submit"
              disabled={
                busy ||
                (!!propertyId && (!context || contextLoading || !!contextError))
              }
            >
              {t(busy ? "Sending…" : "Send feedback")}
            </Button>
          </form>
        )}
      </Card>
      {account.user && <FeedbackHistory key={revision} revision={revision} />}
    </main>
  )
}
