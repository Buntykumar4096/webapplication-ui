export const roomBadges = [
  "Girls Only",
  "Boys Only",
  "Family Only",
  "Bachelors Allowed",
  "Students Allowed",
  "Working Professionals",
  "Couples Allowed",
  "Open to All",
  "No Brokerage",
  "Negotiable",
  "No Deposit",
  "Food Included",
  "Pet Friendly",
  "Electricity Charges Extra",
] as const
export type RoomBadge = (typeof roomBadges)[number]
