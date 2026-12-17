export const roomTypes = [
  "Single Room",
  "Double Sharing Room",
  "Paying Guest (PG)",
  "Hostel",
  "1 RK",
  "1 BHK",
  "2 BHK",
  "Shared Flat",
  "Other",
] as const

export const radiusOptions = [
  { value: "all", label: "No distance limit" },
  ...["0.5", "1", "2", "3", "5", "10", "20"].map((value) => ({
    value,
    label: value === "0.5" ? "500 m" : `${value} km`,
  })),
]

export const defaultSearch = { location: "", budget: "", type: "" }
