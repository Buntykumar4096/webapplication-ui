import Link from "next/link"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { WorkspaceHeader } from "@/components/shell/workspace-header"
export default function NotFound() {
  return (
    <main>
      <WorkspaceHeader />
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState
          title="Page not found"
          description="This page is not available. Explore rooms or add your own listing."
          actions={
            <Button asChild>
              <Link href="/">Back to home</Link>
            </Button>
          }
        />
      </div>
    </main>
  )
}
