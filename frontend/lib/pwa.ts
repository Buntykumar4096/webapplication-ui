import { comm } from "@/lib/communications"
export async function registration() {
  if (!("serviceWorker" in navigator))
    throw new Error("This browser does not support app notifications.")
  return navigator.serviceWorker.register("/sw.js", { scope: "/" })
}
async function bind(
  value: string | null,
  existing?: ServiceWorkerRegistration
) {
  const r = existing || (await registration())
  const worker = r.active || r.waiting || r.installing
  if (!worker) return
  await new Promise<void>((resolve, reject) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => {
      channel.port1.close()
      reject(new Error("Could not secure notification binding. Try again."))
    }, 5000)
    channel.port1.onmessage = () => {
      clearTimeout(timer)
      channel.port1.close()
      resolve()
    }
    worker.postMessage({ type: "BIND_PUSH", value }, [channel.port2])
  })
}
export async function enablePush() {
  if (!("PushManager" in window) || !("Notification" in window))
    throw new Error(
      "Web Push is unavailable. Use in-app notifications; on iOS install to Home Screen first."
    )
  if ((await Notification.requestPermission()) !== "granted")
    throw new Error("Notification permission was not granted.")
  const { publicKey } = await comm<{ publicKey: string }>("/push/key")
  if (!publicKey)
    throw new Error(
      "Web Push is not configured yet. In-app notifications are available."
    )
  await registration()
  const r = await navigator.serviceWorker.ready
  const padded =
    publicKey.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (publicKey.length % 4)) % 4)
  const key = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
  const subscription =
    (await r.pushManager.getSubscription()) ||
    (await r.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key,
    }))
  const data = subscription.toJSON()
  await bind(null)
  const { deviceToken } = await comm<{ deviceToken: string }>(
    "/push/subscriptions",
    {
      endpoint: data.endpoint,
      p256dh: data.keys?.p256dh,
      auth: data.keys?.auth,
    }
  )
  await bind(deviceToken)
}
export async function disablePush() {
  if (!("serviceWorker" in navigator)) return
  const r = await navigator.serviceWorker.getRegistration()
  if (!r) return
  await bind(null, r)
  const subscription = await r.pushManager.getSubscription()
  if (subscription) {
    try {
      await comm("/push/unsubscribe", { endpoint: subscription.endpoint })
    } finally {
      await subscription.unsubscribe()
    }
  }
}
export async function clearPushBinding() {
  if ("serviceWorker" in navigator) {
    const r = await navigator.serviceWorker.getRegistration()
    if (r) await bind(null, r)
  }
}

export async function pushOnDevice() {
  try {
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return false
    const r = await navigator.serviceWorker.getRegistration()
    if (!r?.active || !(await r.pushManager.getSubscription())) return false
    return await new Promise<boolean>((resolve) => {
      const channel = new MessageChannel()
      channel.port1.onmessage = (e) => resolve(Boolean(e.data.enabled))
      r.active!.postMessage({ type: "PUSH_STATUS" }, [channel.port2])
      setTimeout(() => resolve(false), 3000)
    })
  } catch {
    return false
  }
}
