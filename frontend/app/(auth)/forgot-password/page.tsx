import type { Metadata } from "next"
import PasswordRecovery from "@/components/features/auth/password-recovery"
export const metadata: Metadata = {
  title: "Reset password | Kamrawala",
  robots: { index: false, follow: false },
}
export default function Page() {
  return <PasswordRecovery />
}
