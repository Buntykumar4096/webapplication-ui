"use client"
import { useState, type FormEvent } from "react"
import Link from "next/link"
import { api } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
type Result = {
  accountStatus: string
  suspensionReason: string
  appeals: {
    id: number
    message: string
    status: string
    response: string
    createdAt: string
  }[]
}
export function SuspensionAppeal() {
  const [result, setResult] = useState<Result | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("")
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const sending =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
      "send"
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const response = await api("/auth/suspension", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fields.get("email"),
          password: fields.get("password"),
          ...(sending ? { message: fields.get("message") } : {}),
        }),
      })
      setResult(await response.json())
      if (sending) {
        setNotice(
          "Request sent. Your account stays suspended until an administrator accepts your appeal."
        )
        const message = form.elements.namedItem(
          "message"
        ) as HTMLTextAreaElement
        if (message) message.value = ""
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Request failed")
    } finally {
      setBusy(false)
    }
  }
  const pending = result?.appeals.some(
    (a) => a.status === "OPEN" || a.status === "IN_REVIEW"
  )
  return (
    <>
      <WorkspaceHeader />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
        <h1 className="text-3xl font-bold">
          Suspension appeal / निलंबन की समीक्षा
        </h1>
        <p>
          Use your account email and password to see the suspension reason, send
          a review request and check the administrator’s reply. This does not
          log you in.
        </p>
        <form onSubmit={submit} className="space-y-5">
          <Label htmlFor="appeal-email">Account email</Label>
          <Input
            id="appeal-email"
            name="email"
            type="email"
            autoComplete="username"
            maxLength={254}
            required
            disabled={busy}
          />
          <Label htmlFor="appeal-password">Account password</Label>
          <Input
            id="appeal-password"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={100}
            required
            disabled={busy}
          />
          <Button type="submit" value="check" disabled={busy}>
            Check status / स्थिति देखें
          </Button>
          {result && (
            <section className="space-y-3 rounded-lg border p-4">
              <p>
                Account status: <strong>{result.accountStatus}</strong>
              </p>
              {result.suspensionReason && (
                <p>Suspension reason: {result.suspensionReason}</p>
              )}
              {result.appeals.map((a) => (
                <article key={a.id} className="space-y-2 border-t py-3">
                  <p>
                    <strong>
                      Request #{a.id}: {a.status}
                    </strong>
                  </p>
                  <p>{a.message}</p>
                  <p>
                    {a.response
                      ? "Administrator: " + a.response
                      : "Awaiting administrator review."}
                  </p>
                  <p className="text-sm">
                    {new Date(a.createdAt).toLocaleString()}
                  </p>
                </article>
              ))}
            </section>
          )}
          {result?.accountStatus === "BLOCKED" && !pending && (
            <>
              <Label htmlFor="appeal-message">
                Why should your suspension be reviewed? / अपनी बात लिखें
              </Label>
              <Textarea
                id="appeal-message"
                name="message"
                minLength={20}
                maxLength={2000}
                placeholder="Explain what happened and why your account should be restored (20–2000 characters)."
                disabled={busy}
              />
              <Button type="submit" value="send" disabled={busy}>
                Send review request / अनुरोध भेजें
              </Button>
            </>
          )}
          {pending && (
            <p>An appeal is pending. Use Check status to see updates.</p>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
        </form>
        <Link href="/account" className="underline">
          Back to login
        </Link>
      </main>
    </>
  )
}
