import ListRoomForm from "@/components/features/owner/list-room-form"
import { notFound } from "next/navigation"

export default async function EditRoomPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const value = Number(id)
  if (!Number.isSafeInteger(value) || value < 1) notFound()
  return <ListRoomForm editId={value} />
}
