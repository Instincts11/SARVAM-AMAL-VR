import { expect, test, type Page } from "@playwright/test";

async function enter(page: Page, path = "/workspace") {
  await page.goto(path);
  await page.getByRole("button", { name: "Try it without an account" }).click();
  await page.getByRole("button", { name: "Skip" }).click();
}

test("spoken Malayalam request becomes a verified study plan", async ({ page }, info) => {
  await enter(page);
  await page.getByRole("button", { name: "Speak" }).click();
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByLabel("Tell me what you need, in any language")).toHaveValue(/സ്റ്റഡി പ്ലാൻ/);
  await page.getByRole("button", { name: "Send", exact: true }).click();

  await page.getByLabel(/Which subjects/).fill("React, Node.js, SQL");
  const target = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10);
  await page.getByLabel(/target completion date/).fill(target);
  await page.getByLabel(/How many hours/).fill("2");
  await page.screenshot({ path: info.outputPath("questions.png") });
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  await page.getByRole("button", { name: "Approve and start" }).click();
  const pdf = page.getByRole("link", { name: /\.pdf/ });
  await expect(pdf).toBeVisible({ timeout: 25_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), pdf.click()]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  await page.screenshot({ path: info.outputPath("result.png") });

  await page.getByRole("link", { name: /Checked results/ }).click();
  await expect(page.getByText("Tasks are saved in your account")).toBeVisible();
  await page.screenshot({ path: info.outputPath("record.png"), fullPage: true });
  await page.goto("/tasks");
  await expect(page.getByText(/^Weekly goal 1/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("tasks.png") });
});

test("an invented price is blocked and asked for", async ({ page }, info) => {
  await enter(page, "/workspace?q=Make a quotation for twenty office chairs");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const price = page.getByLabel("Price each (₹)");
  await expect(price).toHaveValue("");
  await expect(page.getByLabel("Quantity")).toHaveValue("20");
  await price.fill("4500");
  await page.getByLabel(/Who is this for/).fill("Ravi Traders");
  await page.getByRole("radio", { name: "18%" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText("₹1,06,200.00")).toBeVisible();
  await page.waitForTimeout(600); // let the card finish fading in
  await page.screenshot({ path: info.outputPath("plan.png") });
  await page.getByRole("button", { name: "Approve and start" }).click();
  await expect(page.getByRole("link", { name: /\.xlsx/ })).toBeVisible({ timeout: 25_000 });
});

test("every page loads, fits the screen and logs no errors", async ({ page }, info) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && !m.text().includes("401") && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: info.outputPath("landing.png") });
  await page.screenshot({ path: info.outputPath("landing-full.png"), fullPage: true });
  for (const path of ["how-it-works", "use-cases", "trust", "sign-in"]) {
    await page.goto(`/${path}`);
    await expect(page.locator("main h1").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
    await page.screenshot({ path: info.outputPath(`public-${path}.png`), fullPage: true });
  }
  await enter(page, "/dashboard");
  for (const path of ["dashboard", "workspace", "tasks", "templates", "automations", "activity", "sarvam", "settings"]) {
    await page.goto(`/${path}`);
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(page.locator(".skeleton")).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
    await page.screenshot({ path: info.outputPath(`${path}.png`), fullPage: true });
  }
  expect(problems).toEqual([]);
});

test("a ready-made automation opens in the builder", async ({ page }) => {
  await enter(page, "/automations");
  await page.getByRole("button", { name: "Use: After a quotation" }).click();
  await expect(page.getByLabel("Task title contains")).toHaveValue("quotation");
  await page.getByRole("button", { name: "Save automation" }).click();
  await expect(page.getByRole("switch")).toHaveAttribute("aria-checked", "true");
});

test("an automation can be built, run and downloaded", async ({ page }) => {
  await enter(page, "/automations");
  await page.getByRole("button", { name: "New automation" }).click();
  await page.getByRole("button", { name: "Save automation" }).click();
  await expect(page.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Run once now" }).click();
  await expect(page.getByRole("link", { name: "Download report" })).toBeVisible();
});
