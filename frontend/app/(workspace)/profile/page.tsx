import type { Metadata } from "next"
import OwnerProfile from "@/components/features/profile/owner-profile"
export const metadata: Metadata = { title: "My rooms | RoomKhojo" }
export default function ProfilePage() {
  return <OwnerProfile />
}
