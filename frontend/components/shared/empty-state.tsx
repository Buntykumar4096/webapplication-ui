"use client"
import type { ReactNode } from "react"
import { useT } from "@/components/shared/app-preferences"
import { Home } from "lucide-react"

export function EmptyState({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  const t = useT()
  return (
    <div className="grid justify-items-center gap-3 rounded-xl border border-dashed border-border bg-card px-5 py-14 text-center">
      <Home className="size-8 text-primary/60" />
      <h2 className="text-xl font-semibold">{t(title)}</h2>
      {description && (
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {actions && <div className="mt-2">{actions}</div>}
    </div>
  )
}
