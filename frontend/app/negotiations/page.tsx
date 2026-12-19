import { Suspense } from "react"
import { Negotiations } from "@/components/features/communication/negotiations"
export const metadata = {
  title: "Rent negotiations | Kamrawala",
  robots: { index: false, follow: false },
}
export default function Page() {
  return (
    <Suspense fallback={<p>Loading negotiations...</p>}>
      <Negotiations />
    </Suspense>
  )
}
