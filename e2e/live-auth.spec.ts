import { expect, test } from "@playwright/test";

const username = process.env.KEYCLOAK_TEST_USERNAME;
const password = process.env.KEYCLOAK_TEST_PASSWORD;

test.describe("live Keycloak authentication", () => {
  test.skip(
    !username || !password,
    "Set dedicated, non-production Keycloak test credentials to opt in",
  );

  test("signs in, returns to study247live, and signs out", async ({ page }) => {
    await page.goto("/login/?returnTo=%2Fdashboard%2F");
    await page.getByRole("button", { name: "Continue to sign in" }).click();
    await page.getByLabel(/username|email/i).fill(username!);
    await page.getByLabel(/password/i).fill(password!);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/$/);
    await expect(page.getByText(/Welcome,/)).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
