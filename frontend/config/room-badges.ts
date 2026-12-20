export const roomBadges = [
  "Girls Only",
  "Boys Only",
  "Family Only",
  "Bachelors Only",
] as const
export type RoomBadge = (typeof roomBadges)[number]
export const customBadgePrefix = "Other: "
export function normalizeBadges(values: string[] = []) {
  return [
    ...new Set(
      values
        .map((v) => (v === "Bachelors Allowed" ? "Bachelors Only" : v))
        .filter(
          (v) =>
            roomBadges.includes(v as RoomBadge) ||
            (v.startsWith(customBadgePrefix) &&
              v.length > 7 &&
              v.length <= 67 &&
              !/[|\r\n]/.test(v))
        )
    ),
  ].slice(0, 5)
}
export const badgeLabel = (value: string) =>
  value.startsWith(customBadgePrefix)
    ? value.slice(customBadgePrefix.length)
    : (
        {
          "Girls Only": "Only for girls",
          "Boys Only": "Only for boys",
          "Family Only": "Family only",
          "Bachelors Only": "Bachelor only",
        } as Record<string, string>
      )[value] || value
