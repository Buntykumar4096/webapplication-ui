import type { Metadata } from "next"
import { ListHostelScreen } from "@/components/features/hostel/hostel-screens"

export const metadata: Metadata = { title: "List your Hostel or PG | Kamrawala" }

export default function Page() {
  return <ListHostelScreen />
}
