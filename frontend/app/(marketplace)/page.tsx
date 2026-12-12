import type { Metadata } from "next"
import RoomDiscovery from "@/components/features/discovery/room-discovery"
export const metadata: Metadata = { title: "RoomKhojo | Find your next room" }
export default function HomePage() {
  return <RoomDiscovery />
}
