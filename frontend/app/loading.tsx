"use client"
import { useLoadingProgress } from "@/components/shared/loading-progress"
import { Brand } from "@/components/shell/brand"
export default function Loading() {
  useLoadingProgress(true)
  return (
    <main
      role="status"
      aria-label="Loading RoomKhojo"
      className="mx-auto grid min-h-screen max-w-6xl content-start gap-8 p-6"
    >
      <Brand />
      <div className="h-72 animate-pulse rounded-xl bg-muted" />
      <p className="text-muted-foreground">Loading…</p>
    </main>
  )
}
