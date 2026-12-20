export const columns: Record<string, string[]> = {
  users: [
    "name",
    "email",
    "mobile",
    "status",
    "pendingAppeals",
    "listingCount",
    "createdAt",
  ],
  listings: [
    "imageId",
    "id",
    "type",
    "createdAt",
    "title",
    "ownerName",
    "city",
    "locality",
    "monthlyRentPaise",
    "availability",
    "moderationStatus",
  ],
  reports: [
    "submittedBy",
    "category",
    "description",
    "status",
    "propertyId",
    "createdAt",
  ],
  admins: ["name", "email", "role", "status", "permissions", "lastLogin"],
  logs: [
    "actorName",
    "action",
    "resource",
    "resourceId",
    "previousStatus",
    "newStatus",
    "reason",
    "createdAt",
  ],
}
export function label(value: string) {
  if (value === value.toUpperCase())
    return value
      .toLowerCase()
      .replaceAll("_", " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
  return value
    .replace(/([A-Z])/g, " $1")
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase())
}
export function cell(key: string, value: unknown) {
  if (value == null || value === "") return "—"
  if (key === "monthlyRentPaise")
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
    }).format(Number(value) / 100)
  if (key.endsWith("At") || key === "lastLogin")
    return new Date(String(value)).toLocaleString()
  return String(value)
}
