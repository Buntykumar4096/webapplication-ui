import type { Metadata } from "next"
import ListRoomForm from "@/components/features/owner/list-room-form"
export const metadata: Metadata = { title: "List your room | Kamrawala" }
export default function ListRoomPage() {
  return <ListRoomForm />
}
