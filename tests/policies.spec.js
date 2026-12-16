import { test, expect } from "@playwright/test";
test("compare refund and capacity boundaries and export a decision", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto("/");
  await page.locator("#refund").click();
  await expect(page.locator("#matrix")).toContainText("Day 31");
  await page.locator("#limit").fill("14");
  await expect(page.locator("#matrix")).toContainText("Day 15");
  await page.locator("#rule1").click();
  const download = page.waitForEvent("download");
  await page.locator("#testFile").click();
  expect((await download).suggestedFilename()).toBe("refund.test.mjs");
  await page.locator("#family").selectOption("seats");
  await expect(page.locator("#matrix")).toContainText("Active 8");
  await expect(page.locator("#testFile")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.locator("#backShip").click();
  await expect(page.locator("#find")).toBeVisible();
});
