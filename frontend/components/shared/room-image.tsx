import Image from "next/image"
import { Home } from "lucide-react"
import { cn } from "@/lib/utils"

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
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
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
