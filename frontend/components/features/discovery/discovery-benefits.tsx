"use client"
import { House, Layers, CalendarDays, MapPin } from "lucide-react"
import { useT } from "@/components/shared/app-preferences"
const benefits = [
  { Icon: House, title: "Owner listings", text: "Rooms posted by owners" },
  {
    Icon: Layers,
    title: "Multiple room types",
    text: "Room, PG, Hostel, Flat & more",
  },
  {
    Icon: CalendarDays,
    title: "Live availability",
    text: "Available now or upcoming",
  },
  { Icon: MapPin, title: "Search near you", text: "Find rooms in your area" },
]
export function DiscoveryBenefits() {
  const t = useT()
  return (
    <section
      aria-label={t("Find your next room")}
      className="mx-auto hidden max-w-[1536px] px-6 pt-5 sm:block"
    >
      <div className="grid grid-cols-2 gap-y-4 rounded-2xl border border-border/40 bg-card px-3 py-4 shadow-sm lg:grid-cols-4">
        {benefits.map(({ Icon, title, text }) => (
          <div
            key={title}
            className="flex min-w-0 items-center gap-4 border-border px-3 even:border-l lg:border-l lg:first:border-l-0 xl:px-5"
          >
            <Icon className="size-8 shrink-0 text-primary" />
            <div>
              <h3 className="text-sm font-bold">{t(title)}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{t(text)}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
