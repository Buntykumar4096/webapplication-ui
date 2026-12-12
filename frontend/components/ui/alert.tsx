"use client"
import type { ReactNode } from "react"
import { useT } from "@/components/shared/app-preferences"
import { AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

export function Alert({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const t = useT()
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2 rounded-md bg-destructive-soft p-3 text-sm leading-relaxed text-destructive",
        className
      )}
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <div>{typeof children === "string" ? t(children) : children}</div>
    </div>
  )
}
