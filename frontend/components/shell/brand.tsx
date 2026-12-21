import { cn } from "@/lib/utils"
import Image from "next/image"
import Link from "next/link"
export function Brand({
  compact = false,
  className = "",
}: {
  compact?: boolean
  className?: string
}) {
  return (
    <Link
      href="/"
      aria-label="Kamrawala home"
      className={cn(
        "brand-logo relative inline-block shrink-0 overflow-hidden rounded-md bg-white align-middle focus-visible:outline-2 focus-visible:outline-ring " +
          (compact ? "w-[140px] min-[375px]:w-[180px] sm:w-60" : "w-60") +
          " ",
        className
      )}
      style={{ aspectRatio: "1691 / 446" }}
    >
      <Image
        src="/brand/kamrawala-logo.png"
        alt="Kamrawala"
        width={2172}
        height={724}
        sizes={
          compact
            ? "(max-width: 374px) 180px, (max-width: 639px) 232px, 310px"
            : "310px"
        }
        preload={compact}
        className="absolute h-auto max-w-none"
        style={{ width: "128.44%", left: "-14.96%", top: "-34.3%" }}
      />
    </Link>
  )
}
