import { expect, type APIRequestContext } from "@playwright/test"
// Local integration fixture only. The SMTP mailbox keeps test emails in memory.
export async function verificationCode(email: string) {
  let code = ""
  await expect
    .poll(
      async () => {
        const r = await fetch(
          "http://127.0.0.1:2527/mail?to=" + encodeURIComponent(email)
        )
        code = (await r.json()).code || ""
        return code.length
      },
      { timeout: 15000 }
    )
    .toBe(6)
  await fetch("http://127.0.0.1:2527/mail?to=" + encodeURIComponent(email), {
    method: "DELETE",
  })
  return code
}
export async function registerVerified(
  request: APIRequestContext,
  fields: { name: string; email: string; password: string }
) {
  const r = await request.post("/api/v1/auth/register", {
    headers: { "X-Requested-With": "RoomKhojo" },
    data: { ...fields, mobile: "9876543210" },
  })
  expect(r.status()).toBe(201)
  const data = await r.json()
  const code = await verificationCode(fields.email)
  const verified = await request.post("/api/v1/auth/verify-otp", {
    headers: { "X-Requested-With": "RoomKhojo" },
    data: {
      email: fields.email,
      challenge: data.challenge,
      code,
      purpose: "REGISTER",
    },
  })
  expect(verified.status()).toBe(200)
}
