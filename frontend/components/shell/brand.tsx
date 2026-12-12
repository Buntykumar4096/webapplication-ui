import Link from "next/link"
import { Home } from "lucide-react"

export function Brand() {
  return (
    <Link
      href="/"
      aria-label="RoomKhojo home"
      className="inline-flex shrink-0 items-center text-xl font-bold tracking-tight text-foreground sm:text-2xl"
    >
      <span className="mr-2 grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Home className="size-5" />
      </span>
      room<span className="font-normal">khojo</span>
      <span className="text-accent">.</span>
    </Link>
  )
}
