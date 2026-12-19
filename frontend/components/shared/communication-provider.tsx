"use client"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useCurrentUser } from "@/hooks/use-current-user"
import { comm } from "@/lib/communications"
type Event = { type: string; conversationId?: number; online?: boolean }
type Connection = {
  connected: boolean
  messages: number
  notifications: number
  view: (id: number) => void
  typing: (id: number) => void
  subscribe: (listener: (e: Event) => void) => () => void
}
const Context = createContext<Connection>({
  connected: false,
  messages: 0,
  notifications: 0,
  view: () => {},
  typing: () => {},
  subscribe: () => () => {},
})
export const useCommunication = () => useContext(Context)
export function CommunicationProvider({ children }: { children: ReactNode }) {
  const { user } = useCurrentUser(),
    [connected, setConnected] = useState(false),
    [counts, setCounts] = useState({ messages: 0, notifications: 0 }),
    listeners = useRef(new Set<(e: Event) => void>()),
    socket = useRef<WebSocket | null>(null),
    viewed = useRef(0)
  const userId = user?.id
  useEffect(() => {
    let stopped = false,
      timer: ReturnType<typeof setTimeout>,
      heartbeat: ReturnType<typeof setInterval>,
      attempt = 0
    const count = () =>
      comm<{ messages: number; notifications: number }>("/counts")
        .then((v) => {
          if (!stopped) setCounts(v)
        })
        .catch(() => {})
    async function connect() {
      if (stopped || !userId) return
      try {
        const { ticket } = await comm<{ ticket: string }>("/ticket", {})
        if (stopped) return
        const origin =
          process.env.NEXT_PUBLIC_WS_URL ||
          (location.hostname === "localhost" ||
          location.hostname === "127.0.0.1"
            ? "ws://127.0.0.1:8080/ws/communications"
            : "")
        if (!origin) return
        const ws = new WebSocket(origin)
        socket.current = ws
        ws.onopen = () => ws.send(JSON.stringify({ type: "auth", ticket }))
        ws.onmessage = (event) => {
          if (stopped) return
          let data: Event
          try {
            data = JSON.parse(event.data)
          } catch {
            return
          }
          if (data.type === "ready") {
            attempt = 0
            setConnected(true)
            ws.send(
              JSON.stringify({
                type: "view",
                conversationId:
                  document.visibilityState === "visible" ? viewed.current : 0,
              })
            )
            void count()
          }
          if (data.type === "changed") {
            void count()
          }
          for (const listener of listeners.current) listener(data)
        }
        ws.onclose = () => {
          if (stopped) return
          setConnected(false)
          if (!stopped)
            timer = setTimeout(
              () => void connect(),
              Math.min(30000, 1000 * 2 ** attempt++) + Math.random() * 500
            )
        }
        ws.onerror = () => ws.close()
      } catch {
        if (!stopped) timer = setTimeout(() => void connect(), 10000)
      }
    }
    const visibility = () => {
      if (document.visibilityState === "visible") void count()
      if (socket.current?.readyState === WebSocket.OPEN)
        socket.current.send(
          JSON.stringify({
            type: "view",
            conversationId:
              document.visibilityState === "visible" ? viewed.current : 0,
          })
        )
    }
    if (userId) {
      void count()
      void connect()
      heartbeat = setInterval(() => {
        if (socket.current?.readyState === WebSocket.OPEN)
          socket.current.send(JSON.stringify({ type: "ping" }))
      }, 30000)
      document.addEventListener("visibilitychange", visibility)
    } else
      queueMicrotask(() => {
        if (!stopped) {
          setCounts({ messages: 0, notifications: 0 })
          setConnected(false)
        }
      })
    return () => {
      stopped = true
      clearTimeout(timer)
      clearInterval(heartbeat)
      document.removeEventListener("visibilitychange", visibility)
      socket.current?.close()
      socket.current = null
    }
  }, [userId])
  const send = useCallback((type: string, id: number) => {
    if (socket.current?.readyState === WebSocket.OPEN)
      socket.current.send(JSON.stringify({ type, conversationId: id }))
  }, [])
  const view = useCallback(
    (id: number) => {
      viewed.current = id
      send("view", document.visibilityState === "visible" ? id : 0)
    },
    [send]
  )
  const typing = useCallback((id: number) => send("typing", id), [send])
  const subscribe = useCallback((listener: (e: Event) => void) => {
    listeners.current.add(listener)
    return () => {
      listeners.current.delete(listener)
    }
  }, [])
  return (
    <Context.Provider
      value={{
        connected,
        ...counts,
        view,
        typing,
        subscribe,
      }}
    >
      {children}
    </Context.Provider>
  )
}
