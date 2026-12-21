import { test, expect, type Page } from "@playwright/test"
test.use({ serviceWorkers: "block" })
async function fixture(page: Page, initiallySignedIn = true) {
  const state = {
    signedIn: initiallySignedIn,
    me: 0,
    refresh: 0,
    login: 0,
    loginFailure: false,
    loginProfile: true,
    refreshProfile: false,
    holdLogin: false,
    releaseLogin: () => {},
    expire: false,
  }
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith("/auth/refresh")) {
      state.refresh++
      return route.fulfill({
        status: state.signedIn && !state.expire ? 200 : 401,
        json: {
          accessToken: "test-only-token",
          ...(state.refreshProfile
            ? {
                user: {
                  id: 2,
                  name: "Fast User",
                  email: "fixture@example.invalid",
                  roles: ["TENANT"],
                },
              }
            : {}),
        },
      })
    }
    if (path.endsWith("/auth/me")) {
      state.me++
      await new Promise((resolve) => setTimeout(resolve, 180))
      return route.fulfill({
        status: state.signedIn ? 200 : 401,
        json: {
          id: 2,
          name: "Fast User",
          email: "fixture@example.invalid",
          roles: ["TENANT"],
        },
      })
    }
    if (path.endsWith("/auth/login")) {
      state.login++
      if (state.holdLogin)
        await new Promise<void>((resolve) => {
          state.releaseLogin = resolve
        })
      if (state.loginFailure)
        return route.fulfill({
          status: 401,
          json: { message: "Invalid email or password." },
        })
      state.signedIn = true
      return route.fulfill({
        json: {
          accessToken: "test-only-token",
          ...(state.loginProfile
            ? {
                user: {
                  id: 2,
                  name: "Fast User",
                  email: "fixture@example.invalid",
                  roles: ["TENANT"],
                },
              }
            : {}),
        },
      })
    }
    if (path.endsWith("/auth/logout")) {
      state.signedIn = false
      return route.fulfill({ status: 204 })
    }
    if (path.endsWith("/communications/counts"))
      return route.fulfill({ json: { messages: 0, notifications: 0 } })
    if (path.endsWith("/communications/ticket"))
      return route.fulfill({ json: { ticket: "test-only-ticket" } })
    if (path.endsWith("/properties/saved/ids"))
      return route.fulfill({ json: [] })
    return route.fulfill({ json: [] })
  })
  return state
}
async function enterLogin(page: Page) {
  await page.goto("/account")
  await page.getByLabel("Email address").fill("fixture@example.invalid")
  await page.getByLabel("Password", { exact: true }).fill("test-only-password")
}
test("one account request is shared across components and reused on navigation", async ({
  page,
}) => {
  const state = await fixture(page)
  await page.goto("/")
  await page.getByRole("button", { name: "My profile: Fast User" }).click()
  await page.getByRole("menuitem", { name: "My profile", exact: true }).click()
  await expect(page).toHaveURL(/profile$/)
  await expect(
    page.getByRole("heading", { name: "My rooms", exact: true })
  ).toBeVisible()
  await page.getByRole("link", { name: "Kamrawala home", exact: true }).click()
  await page
    .getByRole("link", { name: "List your room", exact: true })
    .first()
    .click()
  await expect(page.getByLabel("Room title")).toBeVisible()
  expect(state.me).toBe(1)
  expect(state.refresh).toBe(1)
})
test("login counter advances and uses the returned profile without another request", async ({
  page,
}, testInfo) => {
  const state = await fixture(page, false)
  await page.setViewportSize({ width: 375, height: 812 })
  await enterLogin(page)
  state.holdLogin = true
  await expect(
    page.getByRole("progressbar", { name: "Loading progress" })
  ).toHaveCount(0)
  await page.evaluate(() => {
    const values: number[] = []
    ;(window as unknown as { loadingValues: number[] }).loadingValues = values
    new MutationObserver(() => {
      const value = document
        .querySelector('[role="progressbar"]')
        ?.getAttribute("aria-valuenow")
      if (value) values.push(Number(value))
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-valuenow"],
    })
  })
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect.poll(() => state.login).toBe(1)
  const progress = page.getByRole("progressbar", { name: "Loading progress" })
  await expect(progress).toBeVisible()
  await expect
    .poll(async () => Number(await progress.getAttribute("aria-valuenow")))
    .toBeGreaterThan(1)
  expect(Number(await progress.getAttribute("aria-valuenow"))).toBeLessThan(100)
  await expect(progress).toContainText("estimated")
  const box = await progress.boundingBox()
  expect(box).not.toBeNull()
  expect(Math.abs(box!.x + box!.width / 2 - 375 / 2)).toBeLessThan(2)
  expect(Math.abs(box!.y + box!.height / 2 - 812 / 2)).toBeLessThan(2)
  await expect(progress.locator("svg line")).toHaveCount(68)

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
  await page.screenshot({
    path: testInfo.outputPath("login-progress-mobile.png"),
    fullPage: true,
  })
  state.releaseLogin()
  await expect(page).toHaveURL(/\/$/)
  await expect(
    page
      .getByRole("navigation", { name: "Mobile navigation" })
      .getByRole("button", { name: "Profile", exact: true })
  ).toBeVisible()
  await expect(progress).toHaveCount(0)
  expect(state.me).toBe(0)
  expect(
    await page.evaluate(
      () => (window as unknown as { loadingValues: number[] }).loadingValues
    )
  ).toContain(100)
})
test("failed sign-in ends the progress indicator and leaves a usable retry", async ({
  page,
}) => {
  const state = await fixture(page, false)
  await enterLogin(page)
  state.loginFailure = true
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(
    page.getByText("Invalid email or password.", { exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("progressbar", { name: "Loading progress" })
  ).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: "Log in", exact: true }).last()
  ).toBeEnabled()
})
test("logout clears the shared identity immediately across the header and pages", async ({
  page,
}) => {
  const state = await fixture(page)
  await page.goto("/")
  await expect(
    page.getByRole("button", { name: "My profile: Fast User" })
  ).toBeVisible()
  await page.getByRole("button", { name: "My profile: Fast User" }).click()
  await page.getByRole("menuitem", { name: "Log out", exact: true }).click()
  await expect(
    page.getByRole("button", { name: "My profile: Fast User" })
  ).toHaveCount(0)
  await expect(
    page.getByRole("link", { name: "Log in / Sign up", exact: true }).first()
  ).toBeVisible()
  await page
    .getByRole("link", { name: "List your room", exact: true })
    .first()
    .click()
  await expect(
    page.getByText("Log in before filling in your room details.", {
      exact: true,
    })
  ).toBeVisible()
  expect(state.me).toBe(1)
})

test("an expired session clears all cached account UI without waiting for the cache age", async ({
  page,
}) => {
  const state = await fixture(page)
  await page.goto("/")
  await expect(
    page.getByRole("button", { name: "My profile: Fast User" })
  ).toBeVisible()
  state.expire = true
  await page.route("**/api/v1/communications/conversations?*", (route) =>
    route.fulfill({ status: 403, json: {} })
  )
  await page.getByRole("link", { name: "Messages", exact: true }).click()
  await expect(
    page.getByText("Log in to view your messages", { exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "My profile: Fast User" })
  ).toHaveCount(0)
  expect(state.me).toBe(1)
})

test("older login responses still use exactly one shared profile request", async ({
  page,
}) => {
  const state = await fixture(page, false)
  state.loginProfile = false
  await enterLogin(page)
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(page).toHaveURL(/\/$/)
  await expect(
    page.getByRole("button", { name: "My profile: Fast User" })
  ).toBeVisible()
  expect(state.me).toBe(1)
})

test("session restoration reuses its validated profile once and later rechecks the account", async ({
  page,
}) => {
  await page.clock.install()
  const state = await fixture(page)
  state.refreshProfile = true
  await page.goto("/")
  await expect(
    page.getByRole("button", { name: "My profile: Fast User" })
  ).toBeVisible()
  expect(state.refresh).toBe(1)
  expect(state.me).toBe(0)
  await page.clock.fastForward(31000)
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange"))
  )
  await expect.poll(() => state.me).toBe(1)
})
test("message and notification navigation stay visible while the backend session is starting", async ({
  page,
}) => {
  await fixture(page)
  let release = () => {}
  const gate = new Promise<void>((resolve) => (release = resolve))
  await page.route("**/api/v1/auth/refresh", async (r) => {
    await gate
    await r.fulfill({
      json: {
        accessToken: "fixture",
        user: {
          id: 2,
          name: "Fast User",
          email: "fixture@example.invalid",
          roles: ["TENANT"],
        },
      },
    })
  })
  await page.goto("/messages")
  await expect(page.getByRole("link", { name: "Kamrawala home" })).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Back", exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("heading", { name: "Messages", exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "My profile: Fast User" })
  ).toHaveCount(0)
  release()
  await expect(
    page.getByRole("button", { name: "My profile: Fast User" })
  ).toBeVisible()
})
