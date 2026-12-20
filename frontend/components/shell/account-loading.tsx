"use client"
import { WorkspaceHeader } from "./workspace-header"
import { useT } from "@/components/shared/app-preferences"
export function AccountLoading({ title }: { title: string }) {
  const t = useT()
  return (
    <>
      <WorkspaceHeader />
      <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6" aria-busy="true">
        <h1 className="text-2xl font-bold">{t(title)}</h1>
        <p role="status" className="text-sm text-muted-foreground">
          {t("Checking your session…")}
        </p>
        <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
          <div className="h-24 rounded-xl bg-muted" />
          <div className="h-24 rounded-xl bg-muted" />
        </div>
      </main>
    </>
  )
}
