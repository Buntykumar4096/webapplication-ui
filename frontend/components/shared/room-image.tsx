"use client"

import Image from "next/image"
import { useEffect, useState } from "react"
import { Home } from "lucide-react"
import { cn } from "@/lib/utils"
import { api } from "@/lib/api"

export function RoomImage({
  src,
  alt,
  className,
  priority = false,
}: {
  src: string | null
  alt: string
  className?: string
  priority?: boolean
}) {
  const [loaded, setLoaded] = useState<{ source: string; url: string } | null>(
    null
  )
  const privateApi = !!src && /^\/api\/v1\/properties\/images\/\d+$/.test(src)
  useEffect(() => {
    if (!src || !privateApi) return
    const controller = new AbortController()
    let objectUrl: string | undefined
    // Include the existing bearer token for owner previews. Anonymous visitors receive only eligible images.
    api(src.replace("/api/v1", ""), { signal: controller.signal })
      .then((r) => r.blob())
      .then((blob) => {
        if (!controller.signal.aborted) {
          objectUrl = URL.createObjectURL(blob)
          setLoaded({ source: src, url: objectUrl })
        }
      })
      .catch(() => {})
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [src, privateApi])
  const url = privateApi ? (loaded?.source === src ? loaded.url : null) : src
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {url ? (
        <Image
          src={url}
          alt={alt}
          fill
          sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw"
          className="object-cover"
          priority={priority}
          unoptimized
        />
      ) : (
        <div className="grid h-full min-h-48 place-items-center">
          <Home className="size-10 text-primary/40" />
          <span className="sr-only">No photo available</span>
        </div>
      )}
    </div>
  )
}
