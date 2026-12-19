"use client"
import { useT } from "@/components/shared/app-preferences"
import { roomBadges } from "@/config/room-badges"

export function RoomBadges({ badges }: { badges?: string[] }) {
  const t = useT()
  const selected = roomBadges.filter((badge) => badges?.includes(badge))
  if (!selected.length) return null
  return (
    <ul
      aria-label={t("Room highlights")}
      className="mt-3 flex flex-wrap gap-1.5"
    >
      {selected.map((badge) => (
        <li
          key={badge}
          className={
            "max-w-full rounded-full border px-2.5 py-1 text-xs leading-snug font-semibold break-words " +
            (badge === "Electricity Charges Extra"
              ? "border-amber-500/30 bg-amber-500/10 text-foreground"
              : "border-primary/20 bg-primary/10 text-primary")
          }
        >
          {t(badge)}
        </li>
      ))}
    </ul>
  )
}
