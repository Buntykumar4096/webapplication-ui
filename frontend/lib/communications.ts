import { api } from "@/lib/api"
export async function comm<T>(
  path: string,
  body?: unknown,
  method?: string
): Promise<T> {
  const r = await api(
    "/communications" + path,
    {
      ...(body === undefined
        ? {}
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
      ...(method ? { method } : {}),
    },
    true
  )
  const text = await r.text()
  return text ? (JSON.parse(text) as T) : (undefined as T)
}
