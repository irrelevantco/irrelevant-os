import { expect, type Page } from "@playwright/test";

export async function openWorkspaceAccount(page: Page) {
  const button = page.getByTitle("Workspace and sign out", { exact: true });
  if ((await button.isVisible()) && !(await page.locator("#mobile-account").isVisible()))
    await button.click();
}

export async function openWorkspaceNavigation(page: Page) {
  const trigger = page.getByRole("button", {
    name: "Open workspace navigation",
    exact: true,
  });
  // Server actions may still be redirecting from onboarding. Wait for the
  // responsive shell before choosing the desktop links or phone menu.
  await expect(
    page
      .getByRole("complementary", { name: "Workspace sidebar", exact: true })
      .or(trigger),
  ).toBeVisible();
  if (!(await trigger.isVisible()))
    await page
      .locator(".workspace-sidebar")
      .hover({ position: { x: 12, y: 24 } });
  if (
    (await trigger.isVisible()) &&
    !(await page
      .getByRole("dialog", { name: "Workspace menu", exact: true })
      .isVisible())
  )
    await trigger.click();
}

export async function navigateWorkspace(page: Page, label: string) {
  await openWorkspaceNavigation(page);
  const navigation = page.getByRole("navigation", {
    name: "Workspace navigation",
    exact: true,
  });
  const link = navigation.getByRole("link", { name: label, exact: true });
  if (!(await link.isVisible()))
    await navigation
      .locator("details[data-nav-group]")
      .filter({
        has: page.getByRole("link", {
          name: label,
          exact: true,
          includeHidden: true,
        }),
      })
      .locator(":scope > summary")
      .click();
  await link.click();
  await expect(
    page.getByRole("dialog", { name: "Workspace menu", exact: true }),
  ).toBeHidden();
}

export async function openAgentComposer(page: Page) {
  const launcher = page.getByRole("button", {
    name: "Open iR Agent composer",
    exact: true,
  });
  if (
    (await launcher.count()) &&
    (await launcher.getAttribute("aria-expanded")) === "false"
  )
    await launcher.click();
  const chat = page.getByRole("button", {
    name: "Open chat composer",
    exact: true,
  });
  if (await chat.count()) await chat.click();
  await expect(
    page.getByLabel("Message iR Agent", { exact: true }),
  ).toBeVisible();
}
