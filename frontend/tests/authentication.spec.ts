import { test, expect, type Page } from "@playwright/test"
test.use({ serviceWorkers: "block" })
const challenge = "c".repeat(43),
  grant = "g".repeat(43)
const profile = {
  id: 910,
  name: "Verified owner",
  email: "owner@example.invalid",
  roles: ["TENANT"],
  emailVerified: true,
  mobile: "9876543210",
  mobileVerified: false,
  passwordLogin: true,
  googleLinked: false,
  profileComplete: true,
}
async function fixture(
  page: Page,
  options: { signedIn?: boolean; google?: boolean; incomplete?: boolean } = {}
) {
  let signedIn = !!options.signedIn,
    registrations = 0,
    resets = 0,
    verified = false,
    outage = false,
    user = { ...profile, emailVerified: options.signedIn ? false : true },
    lastReset: Record<string, string> | null = null,
    googleLinked = false
  await page.route("https://accounts.google.com/gsi/client", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: `window.google={accounts:{id:{initialize(o){window.testGoogleOptions=o},renderButton(el){const b=document.createElement('button');b.textContent='Continue with Google';b.type='button';b.onclick=()=>window.testGoogleOptions.callback({credential:'google-identity-fixture'});el.appendChild(b)},cancel(){}}}};`,
    })
  )
  await page.route("**/api/v1/**", async (route) => {
    const p = new URL(route.request().url()).pathname,
      body = () => route.request().postDataJSON()
    if (p.endsWith("/auth/options"))
      return route.fulfill({
        json: { googleClientId: options.google ? "fixture-client" : "" },
      })
    if (p.endsWith("/auth/register")) {
      registrations++
      expect(body().mobile).toBe("9876543210")
      expect(signedIn).toBe(false)
      return route.fulfill({
        status: 201,
        json: {
          challenge: registrations === 1 ? challenge : "d".repeat(43),
          email: profile.email,
          verificationRequired: true,
        },
      })
    }
    if (p.endsWith("/auth/forgot-password"))
      return route.fulfill(
        outage
          ? {
              status: 503,
              json: {
                message:
                  "Email delivery is temporarily unavailable. Please try again later.",
              },
            }
          : {
              json: {
                challenge,
                message:
                  "If this account is eligible, an email has been sent. Check your inbox and spam folder.",
              },
            }
      )
    if (p.endsWith("/auth/email-verification")) {
      expect(body().password).toBe("current-password-123")
      return route.fulfill({ json: { challenge } })
    }
    if (p.endsWith("/auth/verify-otp")) {
      if (body().code !== "123456")
        return route.fulfill({
          status: 400,
          json: {
            message:
              "Code or authorization is invalid or expired. Request a new code and try again.",
          },
        })
      verified = true
      user = { ...user, emailVerified: true }
      return route.fulfill({
        json:
          body().purpose === "RESET"
            ? { resetAuthorization: grant }
            : { message: "Email verified." },
      })
    }
    if (p.endsWith("/auth/reset-password")) {
      resets++
      lastReset = body()
      expect(lastReset?.resetAuthorization).toBe(grant)
      return route.fulfill({
        json: { message: "Password updated. Sign in with your new password." },
      })
    }
    if (p.endsWith("/auth/google/challenge"))
      return route.fulfill({
        json: { nonce: "nonce-fixture", clientId: "fixture-client" },
      })
    if (p.endsWith("/auth/google/link")) {
      expect(body().password).toBe("current-password-123")
      googleLinked = true
      user = { ...user, googleLinked: true, emailVerified: true }
      return route.fulfill({ json: user })
    }
    if (p.endsWith("/auth/google")) {
      signedIn = true
      user = {
        ...user,
        passwordLogin: false,
        googleLinked: true,
        profileComplete: !options.incomplete,
      }
      return route.fulfill({ json: { accessToken: "fixture", user } })
    }
    if (p.endsWith("/auth/profile")) {
      expect(body().mobile).toBe("9876543210")
      user = { ...user, mobile: body().mobile, profileComplete: true }
      return route.fulfill({ json: user })
    }
    if (p.endsWith("/auth/login")) {
      signedIn = true
      return route.fulfill({ json: { accessToken: "fixture", user } })
    }
    if (p.endsWith("/auth/me"))
      return route.fulfill({
        status: signedIn ? 200 : 401,
        json: signedIn ? user : {},
      })
    if (p.endsWith("/auth/refresh"))
      return route.fulfill({
        status: signedIn ? 200 : 401,
        json: signedIn ? { accessToken: "fixture" } : {},
      })
    if (p.endsWith("/communications/counts"))
      return route.fulfill({ json: { messages: 0, notifications: 0 } })
    if (p.endsWith("/communications/ticket"))
      return route.fulfill({ status: 403, json: {} })
    return route.fulfill({ json: [] })
  })
  return {
    get registrations() {
      return registrations
    },
    get resets() {
      return resets
    },
    get verified() {
      return verified
    },
    get reset() {
      return lastReset
    },
    get linked() {
      return googleLinked
    },
    set outage(v: boolean) {
      outage = v
    },
  }
}
test("signup remains unsigned until OTP, supports resend and mobile is collected", async ({
  page,
}) => {
  const state = await fixture(page)
  await page.clock.install()
  await page.goto("/account")
  await page
    .getByRole("button", { name: "Sign up", exact: true })
    .first()
    .click()
  await page.getByLabel("Full name").fill("Verified owner")
  await page.getByLabel("Mobile number", { exact: true }).fill("9876543210")
  await page.getByLabel("Email address").fill(profile.email)
  await page
    .getByLabel("Password", { exact: true })
    .fill("testing-password-123")
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click()
  await expect(
    page.getByRole("heading", { name: "Verify your email" })
  ).toBeVisible()
  await expect(page.getByRole("button", { name: /Resend code/ })).toBeDisabled()
  await page.clock.fastForward(60001)
  await page.getByRole("button", { name: "Resend code", exact: true }).click()
  expect(state.registrations).toBe(2)
  await page.getByLabel("Verification code").fill("123456")
  await page.getByRole("button", { name: "Verify code", exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  expect(state.verified).toBe(true)
})
test("forgot password validates OTP, confirms password and uses one-time authorization", async ({
  page,
}) => {
  const state = await fixture(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto("/account")
  await page.getByRole("link", { name: "Forgot password?" }).click()
  await page.waitForLoadState("networkidle")
  await page.getByLabel("Email address").fill(profile.email)
  await page
    .getByRole("button", { name: "Send verification code", exact: true })
    .click()
  await page.getByLabel("Verification code").fill("000000")
  await page.getByRole("button", { name: "Verify code", exact: true }).click()
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "invalid or expired"
  )
  await page.getByLabel("Verification code").fill("123456")
  await page.getByRole("button", { name: "Verify code", exact: true }).click()
  await page
    .getByLabel("New password", { exact: true })
    .fill("changed-password-123")
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("wrong-password-123")
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click()
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Passwords do not match"
  )
  expect(state.resets).toBe(0)
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("changed-password-123")
  await page.getByRole("button", { name: "Show password", exact: true }).click()
  await expect(
    page.getByLabel("New password", { exact: true })
  ).toHaveAttribute("type", "text")
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click()
  await expect(page.getByRole("status")).toContainText("Password updated")
  expect(state.resets).toBe(1)
  expect(state.reset?.confirmPassword).toBe("changed-password-123")
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
  await expect(page.locator("input[placeholder]")).toHaveCount(0)
})
test("legacy user verifies email from authenticated profile and mobile stays unverified", async ({
  page,
}) => {
  await fixture(page, { signedIn: true })
  await page.goto("/profile")
  await page.getByRole("button", { name: "Manage email and sign-in" }).click()
  await page
    .getByLabel("Current password", { exact: true })
    .fill("current-password-123")
  await page
    .getByRole("button", { name: "Verify your email", exact: true })
    .click()
  await page.getByLabel("Verification code").fill("123456")
  await page.getByRole("button", { name: "Verify code", exact: true }).click()
  await expect(page.getByText("Email verified", { exact: true })).toBeVisible()
  await expect(page.getByText("Not verified", { exact: false })).toBeVisible()
})
test("Google sign-in sends identity to backend and requests missing profile", async ({
  page,
}) => {
  await fixture(page, { google: true, incomplete: true })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto("/account")
  await page
    .getByRole("button", { name: "Continue with Google", exact: true })
    .click()
  await expect(page).toHaveURL(/complete-profile$/)
  await page.getByLabel("Mobile number", { exact: true }).fill("9876543210")
  await page.getByRole("button", { name: "Save profile", exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(
    page.getByRole("link", { name: "My profile: Verified owner" })
  ).toBeVisible()
})
test("existing user explicitly connects Google with current password", async ({
  page,
}) => {
  const state = await fixture(page, { signedIn: true, google: true })
  await page.goto("/profile")
  await page.getByRole("button", { name: "Manage email and sign-in" }).click()
  await page
    .getByLabel("Current password", { exact: true })
    .fill("current-password-123")
  await page
    .getByRole("button", { name: "Connect Google", exact: true })
    .click()
  await page
    .getByRole("button", { name: "Continue with Google", exact: true })
    .click()
  await expect.poll(() => state.linked).toBe(true)
  await expect(page.getByText("Email verified", { exact: true })).toBeVisible()
})
test("email outage leaves recovery form usable", async ({ page }) => {
  const state = await fixture(page)
  state.outage = true
  await page.goto("/forgot-password")
  await page.getByLabel("Email address").fill(profile.email)
  await page
    .getByRole("button", { name: "Send verification code", exact: true })
    .click()
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "temporarily unavailable"
  )
  await expect(
    page.getByRole("button", { name: "Send verification code", exact: true })
  ).toBeEnabled()
})
