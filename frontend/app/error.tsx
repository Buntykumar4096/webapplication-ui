"use client"
import Link from "next/link"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
export default function ErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="mx-auto grid max-w-2xl gap-5 px-4 py-20">
      <h1 className="text-2xl font-bold">Unable to open this page</h1>
      <Alert>
        Please try again. If the problem continues, return to the homepage.
      </Alert>
      <div className="flex gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </main>
  )
}
