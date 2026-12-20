"use client"
import { useEffect, useRef } from "react"
import { usePathname, useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"
let internalHistory = false
export function NavigationTracker() {
  const path = usePathname(),
    previous = useRef<string | null>(null)
  useEffect(() => {
    if (previous.current !== null && previous.current !== path)
      internalHistory = true
    previous.current = path
  }, [path])
  return null
}
export function BackButton() {
  const path = usePathname(),
    router = useRouter(),
    t = useT()
  if (path === "/") return null
  return (
    <Button
      variant="ghost"
      size="sm"
      className="justify-start gap-2 px-0 text-primary lg:col-span-3 lg:justify-self-start"
      onClick={() => {
        if (internalHistory && window.history.length > 1) router.back()
        else router.push("/")
      }}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {t("Back")}
    </Button>
  )
}
