import {
  test,
  expect,
  SESSION_COOKIE_NAME,
  setMockSession,
} from "../fixtures/auth";

test.describe("Authentication", () => {
  test("redirects unauthenticated user to login page", async ({ page }) => {
    await page.goto("/wines");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login page has correct elements", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("CellarBoss").first()).toBeVisible();
    await expect(page.getByText("Email")).toBeVisible();
    await expect(page.getByText("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("preserves callbackUrl when redirecting to login", async ({ page }) => {
    await page.goto("/wines");
    await expect(page).toHaveURL(/callbackUrl=%2Fwines/);
  });

  test("redirects to root by default when no callbackUrl", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });

  test("authenticated user can access protected page", async ({
    adminPage: page,
  }) => {
    await page.goto("/wines");
    await expect(page).not.toHaveURL(/\/login/);
  });

  for (const keepSignedIn of [true, false]) {
    test(`sign-in ${keepSignedIn ? "persists" : "ends with the browser session"} when "Keep me signed in" is ${keepSignedIn ? "ticked" : "left unticked"}`, async ({
      page,
      context,
    }) => {
      await setMockSession("admin");
      await page.goto("/login?callbackUrl=%2Fwines");
      await page.getByLabel("Email").fill("admin@cellarboss.test");
      await page.getByLabel("Password").fill("password");
      const checkbox = page.getByLabel("Keep me signed in");
      await expect(checkbox).not.toBeChecked();
      if (keepSignedIn) await checkbox.click();
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page).toHaveURL(/\/wines$/);

      const cookie = (await context.cookies()).find(
        ({ name }) => name === SESSION_COOKIE_NAME,
      );
      const daysLeft = (cookie!.expires - Date.now() / 1000) / 86400;
      if (keepSignedIn) {
        expect(daysLeft).toBeCloseTo(30, 1);
      } else {
        // Playwright reports -1 for a cookie that ends with the browser session
        expect(cookie!.expires).toBe(-1);
      }
    });
  }

  test("logout button clears session and redirects to login", async ({
    adminPage: page,
  }) => {
    await page.goto("/wines");
    await expect(page).not.toHaveURL(/\/login/);

    // Open the user menu in the sidebar, then click Log out
    await page.getByRole("button", { name: "User menu" }).click();
    await page.getByRole("menuitem", { name: "Log out" }).click();

    // Should redirect to the login page
    await expect(page).toHaveURL(/\/login/);

    // The session should have ended on the server too
    const session = await page.request.get("/api/auth/get-session");
    expect(await session.json()).toBeNull();

    // Session cookie should be cleared — navigating to a protected page
    // should redirect back to login
    await page.goto("/wines");
    await expect(page).toHaveURL(/\/login/);
  });
});
