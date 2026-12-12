import type { Metadata } from "next"
import AccountForm from "@/components/features/auth/account-form"
export const metadata: Metadata = { title: "Log in or sign up | RoomKhojo" }
export default function AccountPage() {
  return <AccountForm />
}
