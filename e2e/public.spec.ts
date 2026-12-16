import { expect, test } from "@playwright/test";

test("landing page offers authentication choices", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "study247live home" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your learning journey starts here." }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible(
    { timeout: 15_000 },
  );
  await expect(
    page.getByRole("link", { name: "Create an account" }).first(),
  ).toBeVisible();
});

test("guest protected route does not render account data", async ({ page }) => {
  await page.goto("/dashboard/");
  await expect(
    page.getByRole("heading", { name: "Sign in to continue" }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByText("Your learning workspace is ready"),
  ).not.toBeVisible();
});
