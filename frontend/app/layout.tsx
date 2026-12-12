import type { Metadata } from "next"
import "./globals.css"
import { AppPreferences } from "@/components/shared/app-preferences"

export const metadata: Metadata = {
  title: "RoomKhojo | Find your place",
  description: "Discover your next monthly rental with RoomKhojo.",
}
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppPreferences>{children}</AppPreferences>
      </body>
    </html>
  )
}
