import { expect, type Page } from "@playwright/test";

// Use the visible buttons so every intervening question runs native validation.
export async function question(
  page: Page,
  number: number,
  name = "Business question",
) {
  const select = page.getByRole("combobox", { name, exact: true });
  const start = Number(await select.inputValue()) + 1;
  const direction = number > start ? 1 : -1;
  for (let n = start; n !== number; n += direction) {
    await select
      .locator("../..")
      .getByRole("button", {
        name: direction === 1 ? "Next" : "Back",
        exact: true,
      })
      .click();
    await expect(select).toHaveValue(String(n + direction - 1));
  }
}
