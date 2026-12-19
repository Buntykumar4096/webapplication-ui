import { Suspense } from "react"
import { Messages } from "@/components/features/communication/messages"
export const metadata = {
  title: "Messages | Kamrawala",
  robots: { index: false, follow: false },
}
export default function Page() {
  return (
    <Suspense fallback={<p>Loading messages…</p>}>
      <Messages />
    </Suspense>
  )
}
