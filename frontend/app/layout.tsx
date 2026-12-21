import { MobileNavigation } from "@/components/shell/mobile-navigation"
import { NavigationTracker } from "@/components/shell/back-navigation"
import { LoadingProgress } from "@/components/shared/loading-progress"
import { CommunicationProvider } from "@/components/shared/communication-provider"
import { PwaControls } from "@/components/shared/pwa-controls"
import type { Metadata, Viewport } from "next"
import "./globals.css"
import { AppPreferences } from "@/components/shared/app-preferences"

export const viewport: Viewport = { themeColor: "#276e58" }
export const metadata: Metadata = {
  appleWebApp: { capable: true, title: "Kamrawala", statusBarStyle: "default" },
  icons: { apple: "/icons/icon-192.png" },
  title: "Kamrawala | Find your place",
  description: "Discover your next monthly rental with Kamrawala.",
}
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppPreferences>
          <NavigationTracker />
          <LoadingProgress />
          <CommunicationProvider>
            {children}
            <PwaControls />
            <MobileNavigation />
          </CommunicationProvider>
        </AppPreferences>
      </body>
    </html>
  )
}
