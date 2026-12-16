import { test, expect } from "@playwright/test";
import { runExport } from "../regression/runner.js";
import { beforeDiscount, afterDiscount } from "../regression/adapters.js";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
});
test("decide, save, export, reopen, replay and safely reset", async ({
  page,
}) => {
  await expect(page.locator(".total strong")).toHaveText(["₹900", "₹950"]);
  await page.locator("#choose1").click();
  await page.locator("#save").click();
  await expect(page.locator(".record")).toContainText("Total ₹950");
  const download = page.waitForEvent("download");
  await page.locator("#download").click();
  const exported = await download;
  const path = await exported.path();
  expect(await runExport(path, afterDiscount, () => {})).toBe(0);
  expect(await runExport(path, beforeDiscount, () => {})).toBe(1);
  const stream = await exported.createReadStream();
  let body = "";
  for await (const chunk of stream) body += chunk;
  expect(JSON.parse(body)[0].expected.total).toBe(950);
  await page.reload();
  await page.locator("#saved").click();
  await page.locator("#replay0").click();
  await expect(page.locator("#save")).toBeDisabled();
  await page.locator("#reset").click();
  await page.locator("#cancel").click();
  await expect(page.locator("#count")).toHaveText("1");
  await page.locator("#reset").click();
  await page.locator("#apply").click();
  await expect(page.locator("#count")).toHaveText("0");
});
test("validation, convergence, search, equivalent and edited rules", async ({
  page,
}) => {
  await page.locator("#choose0").click();
  await page.locator("#coupon").fill("1200");
  await expect(page.getByRole("alert")).toContainText("cannot exceed");
  await page.locator("#coupon").fill("0");
  await expect(page.locator("#delta")).toHaveText("Same outcome");
  await page.locator("#find").click();
  await expect(page.locator("#delta")).toHaveText("₹50 difference");
  await expect(page.locator("#save")).toBeDisabled();
  await page.locator("#edit1").click();
  await page.locator("#timing").selectOption("before");
  await page.locator("#apply").click();
  await page.locator("#find").click();
  await expect(page.locator("#hint")).toContainText("No split");
  await page.locator("#edit0").click();
  await page.locator("#audience").selectOption("members");
  await page.locator("#apply").click();
  await expect(page.locator("#delta")).toHaveText("₹50 difference");
  await page.locator("#member").check();
  await expect(page.locator("#delta")).toHaveText("Same outcome");
});
test("mobile and Jira panel widths stay within viewport", async ({ page }) => {
  for (const width of [360, 480, 620, 801, 960, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator("#choose0")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
