import type { Metadata } from "next"
import OwnerProfile from "@/components/features/profile/owner-profile"
export const metadata: Metadata = { title: "My rooms | Kamrawala" }
export default function ProfilePage() {
  return <OwnerProfile />
}
