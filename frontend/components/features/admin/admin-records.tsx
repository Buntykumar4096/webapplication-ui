"use client"
import Image from "next/image"
import { ClipboardList } from "lucide-react"
import { Button } from "@/components/ui/button"
import { columns, label, cell } from "./admin-display"
type Row = Record<string, unknown>
export function DataTable({
  module,
  rows,
  onSelect,
}: {
  module: string
  rows: Row[]
  onSelect?: (row: Row) => void
}) {
  const cols = columns[module] || []
  return rows.length ? (
    <div className="admin-table-scroll">
      <table>
        <thead>
          <tr>
            {cols.map((key) => (
              <th key={key}>{label(key)}</th>
            ))}
            {onSelect && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={String(row.id)}>
              {cols.map((key) => (
                <td key={key}>
                  {key === "imageId" && row[key] ? (
                    <Image
                      unoptimized
                      width={70}
                      height={55}
                      style={{ objectFit: "cover", borderRadius: 6 }}
                      src={"/api/v1/admin/images/" + row[key]}
                      alt="Room thumbnail"
                    />
                  ) : key.toLowerCase().includes("status") ||
                    key === "availability" ? (
                    <span className="admin-status">{cell(key, row[key])}</span>
                  ) : (
                    cell(key, row[key])
                  )}
                </td>
              ))}
              {onSelect && (
                <td>
                  <Button onClick={() => onSelect(row)}>Manage</Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="admin-empty">
      <ClipboardList />
      <h3>No records found</h3>
      <p>Try another search or status filter.</p>
    </div>
  )
}
export function RecordDetail({
  module,
  detail,
}: {
  module: string
  detail: Row
}) {
  const primary = (detail.listing || detail.user || detail) as Row
  return (
    <>
      <dl className="admin-record">
        {Object.entries(primary)
          .filter(([, v]) => typeof v !== "object" || v === null)
          .map(([key, value]) => (
            <div key={key}>
              <dt>{label(key)}</dt>
              <dd>{cell(key, value)}</dd>
            </div>
          ))}
      </dl>
      {module === "users" && (
        <>
          <h3>Owner’s listings</h3>
          <DataTable
            module="listings"
            rows={(detail.listings as Row[]) || []}
          />
        </>
      )}
      {module === "listings" && (
        <>
          <h3>Moderation history</h3>
          {(detail.history as Row[])?.length ? (
            (detail.history as Row[]).map((row, index) => (
              <p key={index}>
                {String(row.previousStatus)} → {String(row.newStatus)} ·{" "}
                {String(row.reason || "No additional reason")} ·{" "}
                {String(row.adminName)} · {cell("createdAt", row.createdAt)}
              </p>
            ))
          ) : (
            <p>No admin decisions yet.</p>
          )}
        </>
      )}
    </>
  )
}
