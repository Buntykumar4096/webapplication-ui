import { AdminPanel } from "@/components/features/admin/admin-panel"
import { notFound } from "next/navigation"
export const metadata = {
  title: "Administration | Kamrawala",
  robots: { index: false, follow: false },
}
export default async function Page({
  params,
}: {
  params: Promise<{ module: string }>
}) {
  const { module } = await params
  if (
    ![
      "dashboard",
      "users",
      "listings",
      "reports",
      "admins",
      "logs",
      "profile",
      "services",
    ].includes(module)
  )
    notFound()
  return <AdminPanel module={module} />
}
