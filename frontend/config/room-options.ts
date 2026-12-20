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
  { value: "all", label: "None" },
  ...["0.5", "1", "2", "3", "5", "10", "20"].map((value) => ({
    value,
    label: value === "0.5" ? "500 m" : `${value} km`,
  })),
]

export const defaultSearch = {
  location: "",
  budget: "",
  type: "",
  availability: "ALL",
  moveInDate: "",
}

export const availabilityFilters = [
  { value: "ALL", label: "All Rooms" },
  { value: "NOW", label: "Available Now" },
  { value: "DAYS_7", label: "Available Within 7 Days" },
  { value: "DAYS_15", label: "Available Within 15 Days" },
  { value: "DAYS_30", label: "Available Within 30 Days" },
  { value: "DATE", label: "Available From Selected Date" },
]
