type Progress = {
  visible: boolean
  value: number
  label: string
  slow: boolean
}
const initial: Progress = {
  visible: false,
  value: 0,
  label: "Loading…",
  slow: false,
}
let snapshot = initial,
  started = 0
let tick: ReturnType<typeof setInterval> | undefined,
  fade: ReturnType<typeof setTimeout> | undefined
const tasks = new Map<symbol, string>(),
  listeners = new Set<() => void>()
let navigation: ((completed?: boolean) => void) | undefined
let navigationTimeout: ReturnType<typeof setTimeout> | undefined
function publish(value: Progress) {
  snapshot = value
  listeners.forEach((listener) => listener())
}
export const progressSnapshot = () => snapshot
export const serverProgressSnapshot = () => initial
export function subscribeProgress(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export function beginProgress(label = "Loading…") {
  const id = Symbol(label)
  tasks.set(id, label)
  clearTimeout(fade)
  if (!tick) {
    started = Date.now()
    publish({ visible: true, value: 1, label, slow: false })
    tick = setInterval(() => {
      const elapsed = Date.now() - started
      publish({
        ...snapshot,
        value: Math.min(
          95,
          Math.max(
            snapshot.value,
            Math.floor(1 + 94 * (1 - Math.exp(-elapsed / 7000)))
          )
        ),
        slow: elapsed > 20_000,
      })
    }, 250)
  } else publish({ ...snapshot, label })
  return (completed = true) => {
    if (!tasks.delete(id)) return
    if (tasks.size) {
      publish({ ...snapshot, label: [...tasks.values()].at(-1)! })
      return
    }
    clearInterval(tick)
    tick = undefined
    if (!completed) {
      publish({ ...snapshot, visible: false, slow: false })
      return
    }
    publish({ ...snapshot, value: 100, slow: false })
    fade = setTimeout(() => publish({ ...snapshot, visible: false }), 220)
  }
}
export function beginNavigation() {
  clearTimeout(navigationTimeout)
  navigation?.(false)
  navigation = beginProgress()
  navigationTimeout = setTimeout(() => {
    navigation?.(false)
    navigation = undefined
  }, 150_000)
}
export function completeNavigation() {
  clearTimeout(navigationTimeout)
  navigation?.()
  navigation = undefined
}
