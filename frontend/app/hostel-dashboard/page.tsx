import type { Metadata } from "next"
import { HostelDashboard } from "@/components/features/hostel/hostel-screens"

export const metadata: Metadata = { title: "Hostel Owner Dashboard | Kamrawala" }

export default function Page() {
  return <HostelDashboard />
}
