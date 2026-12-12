import { test, expect } from "@playwright/test"

const room = {
  id: 77,
  title: "Comfortable room near the station with balcony",
  type: "Single Room",
  city: "Patna",
  locality: "Rajendra Nagar",
  address: "Building 12, Main Road, near the railway station",
  pinCode: "800026",
  monthlyRentPaise: 650000,
  description: "Bright room with space for a family.",
  imageUrl: null,
  distanceKm: null,
  createdAt: "2026-12-12T00:00:00Z",
}

for (const width of [320, 375, 390, 768, 820, 1024]) {
  test(`pages and room details fit ${width}px screens`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 })
    await page.route("**/api/v1/**", (route) => {
      const path = new URL(route.request().url()).pathname
      const json = path.endsWith("/auth/refresh")
        ? { accessToken: "responsive-test" }
        : path.endsWith("/auth/me")
          ? {
              id: 1,
              name: "VeryLongOwnerNameWithoutAnySpacesForLayoutTesting",
              email:
                "averylongemailaddressforresponsivelayouttesting@example.invalid",
              roles: ["OWNER"],
            }
          : path.endsWith("/tenant/saved-properties")
            ? []
            : [room]
      return route.fulfill({ json })
    })
    for (const path of ["/", "/account", "/list-room", "/profile"]) {
      await page.goto(path)
      await expect(page.getByRole("main")).toBeVisible()
      if (path === "/profile")
        await expect(page.getByText(/Hello,/)).toBeVisible()
      if (path === "/") {
        await page.getByLabel("City or locality", { exact: true }).fill("Patna")
        await page
          .getByRole("button", { name: "Search rooms", exact: true })
          .click()
        await expect(
          page.getByRole("button", { name: room.title, exact: true })
        ).toBeVisible()
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        ),
        `${path} must not scroll horizontally at ${width}px`
      ).toBe(true)
      if (
        (width === 390 || width === 820) &&
        (path === "/" || path === "/list-room")
      )
        await page.screenshot({
          path: testInfo.outputPath(
            `${width}-${path === "/" ? "home" : "form"}.png`
          ),
          fullPage: true,
        })
      if (path === "/") {
        await page
          .getByRole("button", { name: room.title, exact: true })
          .click()
        const dialog = page.getByRole("dialog")
        await expect(dialog).toBeVisible()
        expect(
          await dialog.evaluate(
            (element) => element.scrollWidth <= element.clientWidth
          )
        ).toBe(true)
        const box = await dialog.boundingBox()
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(width)
        await page.getByRole("button", { name: "Close room details" }).click()
      }
    }
  })
}
