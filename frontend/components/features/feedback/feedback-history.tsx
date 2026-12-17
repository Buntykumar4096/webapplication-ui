"use client"
import { useEffect, useState } from "react"
import { api } from "@/lib/api"
import { useT } from "@/components/shared/app-preferences"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Alert } from "@/components/ui/alert"
export const feedbackCategories = [
  { value: "GENERAL_FEEDBACK", label: "General feedback" },
  { value: "FAKE_LISTING", label: "Fake listing" },
  { value: "INCORRECT_INFORMATION", label: "Incorrect room information" },
  { value: "MISLEADING_PHOTOS", label: "Misleading photos" },
  { value: "ROOM_UNAVAILABLE", label: "Room unavailable" },
  { value: "OWNER_COMPLAINT", label: "Complaint about owner" },
]
type Entry = {
  id: number
  message: string
  category: string
  propertyId: number | null
  roomTitle: string | null
  ownerName: string | null
  status: string
  response: string | null
  createdAt: string
  updatedAt: string
}
type Page = { items: Entry[]; total: number }
export function FeedbackHistory({ revision }: { revision: number }) {
  const t = useT(),
    [page, setPage] = useState(0),
    [reload, setReload] = useState(0),
    [data, setData] = useState<Page | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("")
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    queueMicrotask(() => {
      if (active) {
        setLoading(true)
        setError("")
      }
    })
    api(
      "/feedback/mine?page=" + page + "&size=10",
      { signal: controller.signal },
      true
    )
      .then((r) => r.json())
      .then((result) => {
        if (active) setData(result)
      })
      .catch((error) => {
        if (active)
          setError(
            error instanceof Error ? error.message : "Unable to load feedback"
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [page, reload, revision])
  return (
    <section id="my-feedback" className="mx-auto my-8 max-w-2xl px-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">{t("My feedback & complaints")}</h2>
        <Button
          variant="outline"
          onClick={() => setReload((v) => v + 1)}
          disabled={loading}
        >
          {t("Refresh status")}
        </Button>
      </div>
      <p className="mb-5 text-sm text-muted-foreground">
        {t(
          "See the current status and the admin response to your submissions."
        )}
      </p>
      {loading ? (
        <p role="status">{t("Loading feedback…")}</p>
      ) : error ? (
        <Alert>{error}</Alert>
      ) : !data?.items?.length ? (
        <Card className="p-6">
          <p>{t("You have not submitted any feedback yet.")}</p>
        </Card>
      ) : (
        <>
          {data.items.map((item) => (
            <Card key={item.id} className="mb-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {t(
                      feedbackCategories.find((c) => c.value === item.category)
                        ?.label || "Feedback"
                    )}{" "}
                    <span className="text-xs text-muted-foreground">
                      #{item.id}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                <span
                  className={
                    "rounded-full px-3 py-1 text-sm font-semibold " +
                    (item.status === "RESOLVED"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground")
                  }
                >
                  {t(
                    (
                      {
                        OPEN: "Submitted",
                        IN_REVIEW: "Under review",
                        RESOLVED: "Resolved",
                        DISMISSED: "Dismissed",
                      } as Record<string, string>
                    )[item.status] || item.status
                  )}
                </span>
              </div>
              {item.roomTitle && (
                <div className="mt-4 rounded-lg bg-muted p-3 text-sm">
                  <p className="font-semibold">{item.roomTitle}</p>
                  <p>
                    {t("Owner")}: {item.ownerName || t("Unavailable")}
                  </p>
                </div>
              )}
              <p className="mt-4 break-words whitespace-pre-wrap">
                {item.message}
              </p>
              {item.response && (
                <div className="mt-4 border-l-4 border-primary bg-muted p-3">
                  <strong className="text-sm">{t("Admin response")}</strong>
                  <p className="mt-1 break-words whitespace-pre-wrap">
                    {item.response}
                  </p>
                </div>
              )}
              <p className="mt-4 text-xs text-muted-foreground">
                {t("Last updated")}: {new Date(item.updatedAt).toLocaleString()}
              </p>
            </Card>
          ))}
          <div className="flex items-center justify-between gap-3">
            <Button
              variant="outline"
              disabled={page === 0}
              onClick={() => setPage((v) => v - 1)}
            >
              {t("Previous")}
            </Button>
            <span className="text-sm">
              {t("Page")} {page + 1}
            </span>
            <Button
              variant="outline"
              disabled={(page + 1) * 10 >= data.total}
              onClick={() => setPage((v) => v + 1)}
            >
              {t("Next")}
            </Button>
          </div>
        </>
      )}
    </section>
  )
}
