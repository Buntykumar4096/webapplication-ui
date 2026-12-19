import type { Metadata } from "next"
import CompleteProfile from "@/components/features/auth/complete-profile"
export const metadata: Metadata = {
  title: "Complete profile | Kamrawala",
  robots: { index: false, follow: false },
}
export default function Page() {
  return <CompleteProfile />
}
