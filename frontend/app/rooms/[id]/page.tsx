import { Suspense } from "react"
import { notFound } from "next/navigation"
import { PublicRoom } from "@/components/features/rooms/public-room"

export const metadata = {
  title: "Room details | Kamrawala",
  robots: { index: false, follow: true },
}
export default async function RoomPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const value = Number(id)
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(value) || value < 1) notFound()
  return (
    <Suspense fallback={<p>Loading room…</p>}>
      <PublicRoom id={value} />
    </Suspense>
  )
}
