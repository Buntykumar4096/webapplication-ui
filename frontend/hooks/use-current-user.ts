"use client"
import { useEffect, useState } from "react"
import { currentUser } from "@/lib/auth/auth-api"
import type { User } from "@/types"

export function useCurrentUser() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    function refresh() {
      setLoading(true)
      currentUser()
        .then((value) => {
          if (active) setUser(value)
        })
        .catch(() => {
          if (active)
            setError(
              "Unable to load your account. Please check the connection."
            )
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }
    refresh()
    window.addEventListener("kamrawala-auth-changed", refresh)
    return () => {
      window.removeEventListener("kamrawala-auth-changed", refresh)
      active = false
    }
  }, [])
  return { user, setUser, loading, error }
}
