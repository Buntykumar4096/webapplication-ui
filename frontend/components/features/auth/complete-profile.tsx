"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { authDestination } from "@/lib/auth/redirect"
import { api } from "@/lib/api"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useT } from "@/components/shared/app-preferences"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Alert } from "@/components/ui/alert"
import Link from "next/link"
export default function CompleteProfile() {
  const account = useCurrentUser(),
    router = useRouter(),
    t = useT(),
    [name, setName] = useState<string | null>(null),
    [mobile, setMobile] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false)
  return (
    <main className="min-h-screen">
      <WorkspaceHeader />
      <Card className="mx-4 my-8 max-w-md p-6 sm:mx-auto">
        <h1 className="text-2xl font-bold">{t("Complete your profile")}</h1>
        {account.loading ? (
          <p role="status">{t("Please wait...")}</p>
        ) : !account.user ? (
          <Button asChild className="mt-4">
            <Link href="/account">{t("Log in")}</Link>
          </Button>
        ) : (
          <form
            className="mt-5 space-y-5"
            onSubmit={async (e) => {
              e.preventDefault()
              setBusy(true)
              setError("")
              try {
                const r = await api(
                  "/auth/profile",
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      name: name?.trim() || account.user?.name,
                      mobile,
                    }),
                  },
                  true
                )
                account.setUser(await r.json())
                router.replace(authDestination(window.location.search))
              } catch (ex) {
                setError(
                  ex instanceof Error ? t(ex.message) : t("Please try again.")
                )
              } finally {
                setBusy(false)
              }
            }}
          >
            <Field id="profile-name" label={t("Full name")}>
              <Input
                id="profile-name"
                autoComplete="name"
                value={name ?? account.user.name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                required
              />
            </Field>
            <Field id="profile-mobile" label={t("Mobile number")}>
              <Input
                id="profile-mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                pattern="[0-9]{10}"
                value={mobile}
                onChange={(e) =>
                  setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                required
                maxLength={10}
              />
            </Field>
            <p className="text-sm text-muted-foreground">
              {t(
                "Your mobile number is collected without SMS verification and will not be marked verified."
              )}
            </p>
            {error && <Alert>{error}</Alert>}
            <Button type="submit" disabled={busy}>
              {t(busy ? "Please wait..." : "Save profile")}
            </Button>
          </form>
        )}
      </Card>
    </main>
  )
}
