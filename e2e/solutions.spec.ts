import { expect, test, type Page } from "@playwright/test";

async function enter(page: Page, path = "/workspace") {
  await page.goto(path);
  const guest = page.getByRole("button", { name: "Try it without an account" });
  await expect(guest).toBeDisabled(); // the box is never ticked in advance
  await page.getByRole("checkbox", { name: /I am 18 or older/ }).check();
  await guest.click();
  await page.getByRole("button", { name: "Skip" }).click();
}
const box = (page: Page) => page.getByLabel("Tell me what you need, in any language");

for (const [name, words] of [
  ["Quotations and invoices", "Make a quotation for twenty office chairs"], ["Reports and minutes", "Summarise my meeting notes and list the follow-ups"],
  ["Study and work plans", "Create a realistic study schedule for my exams"], ["Reading documents", "Write a short report from the attached document"],
  ["Messages and emails", "Draft a follow-up message to a customer"], ["Tasks and automations", ""],
]) test(`the menu opens ${name}`, async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "the menu is for wider screens");
  await page.goto("/");
  await page.getByRole("button", { name: "Solutions" }).click();
  await page.getByRole("link", { name, exact: true }).first().click();
  await page.getByRole("checkbox", { name: /I am 18 or older/ }).check();
  await page.getByRole("button", { name: "Try it without an account" }).click();
  await page.getByRole("button", { name: "Skip" }).click();
  if (words) await expect(box(page)).toHaveValue(words);
  else await expect(page.getByRole("heading", { name: "Work that repeats itself" })).toBeVisible();
  const choose = page.getByRole("button", { name: "Choose a PDF, photo or text file" });
  await expect(choose).toHaveCount(name === "Reading documents" ? 1 : 0);
});

test("a document is attached and read", async ({ page }) => {
  await enter(page, "/workspace?q=Write a short report from the attached document&attach=1");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choose a PDF, photo or text file" }).click()]);
  await chooser.setFiles({ name: "stock.txt", mimeType: "text/plain", buffer: Buffer.from("We have 40 chairs. Card 4111 1111 1111 1111.") });
  await expect(page.getByText(/stock\.txt: ready to use\. It contains what looks like a card number/)).toBeVisible();
});

test("a card number is stopped, and can be hidden", async ({ page }, info) => {
  await enter(page);
  await box(page).fill("Make a quotation for twenty office chairs, my card is 4111 1111 1111 1111");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("This looks like it contains a card number.")).toBeVisible();
  expect(await page.evaluate(async () => (await (await fetch("/api/conversations")).json()).length)).toBe(0);
  await page.screenshot({ path: info.outputPath("private.png") });
  await page.getByRole("button", { name: "Hide it and send" }).click();
  await expect(page.getByText(/my card is XXXX XXXX XXXX 1111/).first()).toBeVisible();
});

test("an invoice with GST but no GSTIN needs a decision, and a GSTIN settles it", async ({ page }, info) => {
  await enter(page, "/workspace");
  const id = await page.evaluate(async () => {
    const post = async (path: string, body: object) => (await fetch(`/api${path}`, { method: "POST", headers: { "x-saksham": "1", "content-type": "application/json" }, body: JSON.stringify(body) })).json();
    const made = await post("/instructions", { template: "invoice" });
    for (let n = 0; n < 50; n++) { if ((await (await fetch(`/api/executions/${made.execution_id}`)).json()).status === "needs_clarification") break; await new Promise((r) => setTimeout(r, 100)); }
    return made.execution_id as string;
  });
  await page.goto(`/tasks/${id}/execution`);
  await page.getByLabel(/What is the invoice number/).fill("2026-27/001");
  await page.getByLabel(/Who is this for/).fill("Example Traders");
  await page.getByLabel("Item", { exact: true }).fill("Chair");
  await page.getByLabel("Quantity").fill("2");
  await page.getByLabel("Price each (₹)").fill("100");
  await page.getByLabel("HSN/SAC").fill("9401");
  await page.getByRole("radio", { name: "18%" }).click();
  await page.getByText(/Assumptions you can change/).click();
  await page.getByLabel(/Which state is this supplied to/).selectOption("33");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const approve = page.getByRole("button", { name: "Approve and start" });
  await expect(page.getByText("This invoice charges GST but has no GSTIN").first()).toBeVisible();
  await expect(approve).toBeDisabled();
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath("must.png"), fullPage: true });

  await page.goto("/settings");
  await page.getByLabel("Your GSTIN").fill("27AAPFU0939F1ZW");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/This GSTIN has a typing mistake/)).toBeVisible();
  await page.getByLabel("Your GSTIN").fill("27aapfu0939f1zv");
  await page.getByLabel("Business address").fill("1 Example Road, Pune");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();

  await page.goto(`/tasks/${id}/execution`);
  await expect(page.getByText("IGST 18% on items and delivery")).toBeVisible(); // Maharashtra to Tamil Nadu
  await approve.click();
  await expect(page.getByRole("heading", { name: "Tax invoice" })).toBeVisible({ timeout: 25_000 });
  await page.screenshot({ path: info.outputPath("tax-invoice.png"), fullPage: true });
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/activity$/);
});

test("agreement can be taken back and given again", async ({ page }, info) => {
  await enter(page, "/compliance");
  await expect(page.getByText("You agreed to the current privacy notice")).toBeVisible();
  await page.screenshot({ path: info.outputPath("compliance.png"), fullPage: true });
  await page.getByRole("button", { name: "Take it back" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Take it back" }).click();
  const agree = page.getByRole("button", { name: "Agree and continue" });
  await expect(agree).toBeDisabled();
  await page.goto("/workspace?q=Make a quotation for twenty office chairs");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText(/Agree to the privacy notice first/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("withdrawn.png") });
  await page.getByRole("checkbox", { name: /I am 18 or older/ }).check();
  await agree.click();
  await expect(agree).toHaveCount(0);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByLabel("Price each (₹)")).toBeVisible();
});

test("the browser is told to load nothing from elsewhere", async ({ page }) => {
  const answer = await page.goto("/privacy");
  expect(answer!.headers()["content-security-policy"]).toContain("object-src 'none'");
  await expect(page.getByText(/have not published a grievance contact yet/)).toBeVisible();
});
