"use client"
import type { ReactNode } from "react"
import { useT } from "@/components/shared/app-preferences"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export function Field({
  id,
  label,
  required,
  hint,
  error,
  children,
  className,
}: {
  id: string
  label: string
  required?: boolean
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}) {
  const t = useT()
  return (
    <div
      className={cn(
        "grid min-w-0 content-start gap-2",
        error &&
          "[&_button]:border-destructive [&_input]:border-destructive [&_textarea]:border-destructive",
        className
      )}
    >
      <Label htmlFor={id} className="text-[15px]">
        {t(label)}
        {required && (
          <span className="ml-1 text-accent" aria-hidden="true">
            *
          </span>
        )}
      </Label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {t(error)}
        </p>
      )}
      {hint && (
        <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}
