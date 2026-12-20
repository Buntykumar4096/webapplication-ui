import Link from "next/link"
import { Home } from "lucide-react"

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="RoomKhojo home"
      className={
        "inline-flex shrink-0 items-center font-bold tracking-tight text-foreground " +
        (compact
          ? "text-base min-[375px]:text-xl sm:text-2xl"
          : "text-xl sm:text-2xl")
      }
    >
      <span
        className={
          "mr-2 grid place-items-center rounded-lg bg-primary text-primary-foreground " +
          (compact ? "size-8 sm:size-10" : "size-9")
        }
      >
        <Home className="size-5" />
      </span>
      room<span className="font-normal">khojo</span>
      <span className="text-accent">.</span>
    </Link>
  )
}
