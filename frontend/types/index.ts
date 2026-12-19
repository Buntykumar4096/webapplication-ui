export type User = {
  id: number
  name: string
  email: string
  roles: string[]
  emailVerified?: boolean
  mobile?: string | null
  mobileVerified?: boolean
  passwordLogin?: boolean
  googleLinked?: boolean
  profileComplete?: boolean
}

export type Room = {
  badges?: string[]
  negotiable?: boolean
  locationShared?: boolean
  latitude?: number | null
  longitude?: number | null
  status?: string
  moderationStatus?: string
  moderationReason?: string | null
  id: number
  title: string
  type: string
  city: string
  locality: string
  address: string | null
  pinCode: string | null
  monthlyRentPaise: number
  description: string
  imageUrl: string | null
  distanceKm: number | null
  createdAt: string
}

export type Coordinates = { latitude: number; longitude: number }
export type RoomSearch = { location: string; budget: string; type: string }
