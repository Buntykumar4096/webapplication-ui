"use client"
import { useState } from "react"
import dynamic from "next/dynamic"
import { QrCode } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"
const PosterDialog = dynamic(() => import("./poster-dialog"), { ssr: false })
export function GeneratePosterButton({ roomId }: { roomId: number }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <QrCode className="size-4" />
        {t("Generate To-Let Poster")}
      </Button>
      {open && <PosterDialog roomId={roomId} onClose={() => setOpen(false)} />}
    </>
  )
}
