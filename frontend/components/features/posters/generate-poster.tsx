"use client"
import { useState } from "react"
import dynamic from "next/dynamic"
import { QrCode } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"
const PosterDialog = dynamic(() => import("./poster-dialog"), { ssr: false })
export function GeneratePosterButton({
  roomId,
  iconOnly = false,
}: {
  roomId: number
  iconOnly?: boolean
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        variant="outline"
        size={iconOnly ? "icon" : "default"}
        aria-label={t("Generate To-Let Poster")}
        title={t("Generate To-Let Poster")}
        onClick={() => setOpen(true)}
      >
        <QrCode className="size-4" />
        {!iconOnly && t("Generate To-Let Poster")}
      </Button>
      {open && <PosterDialog roomId={roomId} onClose={() => setOpen(false)} />}
    </>
  )
}
