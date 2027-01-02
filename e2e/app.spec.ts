import { expect, test, type Page } from "@playwright/test";

async function enter(page: Page, path = "/workspace") {
  await page.goto(path);
  await page.getByRole("checkbox", { name: /I am 18 or older/ }).check();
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
  for (const path of ["how-it-works", "use-cases", "languages", "trust", "privacy", "terms", "sign-in"]) {
    await page.goto(`/${path}`);
    await expect(page.locator("main h1").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
    // The page clips what sticks out, so a cut-off word would not widen it. Look for the words themselves.
    const cut = await page.evaluate(() => [...document.querySelectorAll("main :is(p, h1, h2, h3, dt, dd, td, th, li > span)")].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > window.innerWidth + 1).map((e) => e.textContent!.slice(0, 40)));
    expect(cut, path).toEqual([]);
    await page.screenshot({ path: info.outputPath(`public-${path}.png`), fullPage: true });
  }
  await enter(page, "/dashboard");
  for (const path of ["dashboard", "workspace", "tasks", "research", "voice", "templates", "automations", "activity", "sarvam", "compliance", "settings"]) {
    await page.goto(`/${path}`);
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(page.locator(".skeleton")).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
    await page.screenshot({ path: info.outputPath(`${path}.png`), fullPage: true });
  }
  expect(problems).toEqual([]);
});

test("research shows proven points and drops the rest", async ({ page }, info) => {
  await enter(page, "/research");
  await page.getByLabel("Your question").fill("Is there a fee for Udyam registration?");
  await page.getByRole("button", { name: "Look it up" }).click();
  await expect(page.getByText("Udyam registration has no fee.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/There will be no fee for filing/)).toBeVisible();
  await expect(page.getByText("Registration costs ₹500.")).toHaveCount(0);
  await expect(page.getByText(/1 point was thrown away/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("research.png"), fullPage: true });
  await page.getByRole("link", { name: "Make a report from this" }).click();
  await expect(page.getByLabel("Tell me what you need, in any language")).toHaveValue(/Udyam registration has no fee/);
});

test("one recording becomes a voice note in another language", async ({ page }, info) => {
  await enter(page, "/voice");
  const record = page.getByRole("button", { name: "Record a voice note" });
  await expect(record).toBeDisabled();
  await page.getByLabel(/This is my own voice/).check();
  await record.click();
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Stop and send" }).click();
  await expect(page.getByText("vanakkam Ravi")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel("Voice note in Tamil")).toBeVisible();
  await page.screenshot({ path: info.outputPath("voice.png"), fullPage: true });
});

test("a language written from the right fits the app", async ({ page }, info) => {
  await enter(page, "/dashboard");
  await page.getByRole("combobox", { name: "Language" }).selectOption("ur-IN");
  await expect(page.locator('div[lang="ur"]').first()).toBeVisible();
  await page.goto("/research");
  await expect(page.locator("main h1")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: info.outputPath("urdu.png") });
});

test("a ready-made automation opens in the builder", async ({ page }) => {
  await enter(page, "/automations");
  await page.getByRole("button", { name: "Use: After a quotation" }).click();
  await expect(page.getByLabel("Task title contains")).toHaveValue("quotation");
  await page.getByRole("button", { name: "Save automation" }).click();
  await expect(page.getByRole("switch")).toHaveAttribute("aria-checked", "true");
});

test("conversations are searched from the sidebar, and the box sits below the ideas", async ({ page }, info) => {
  await enter(page);
  const box = page.getByLabel("Tell me what you need, in any language");
  const idea = page.getByRole("button", { name: "Make a quotation for twenty office chairs" });
  await expect(box).toBeVisible();
  expect((await box.boundingBox())!.y).toBeGreaterThan((await page.getByRole("heading", { name: "Try one of these" }).boundingBox())!.y);
  await idea.click();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByLabel("Price each (₹)")).toBeVisible();
  await expect(box).toHaveValue("");
  if (info.project.name === "mobile") await page.getByRole("button", { name: "Conversations" }).click();
  const search = page.getByRole("searchbox", { name: "Search conversations" });
  await search.fill("nothing like this");
  await expect(page.getByText("Nothing matches.")).toBeVisible();
  await search.fill("chairs");
  await expect(page.getByRole("button", { name: /^Keep / })).toHaveCount(1);
});

test("an automation can be built, run and downloaded", async ({ page }) => {
  await enter(page, "/automations");
  await page.getByRole("button", { name: "New automation" }).click();
  await page.getByRole("button", { name: "Save automation" }).click();
  await expect(page.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Run once now" }).click();
  await expect(page.getByRole("link", { name: "Download report" })).toBeVisible();
});

test("the evidence check on the site keeps only what was said", async ({ page }) => {
  await page.goto("/how-it-works");
  await expect(page.getByText("Kept. You said “twenty”.")).toBeVisible();
  await expect(page.getByText("Dropped. You are asked: What is the price of one?")).toBeVisible();
  await page.getByRole("button", { name: "Add the price" }).click();
  await expect(page.getByText("Kept. You said “3,999”.")).toBeVisible();
  await page.getByLabel("Change this sentence and watch the facts below").fill("Make a quotation for 200 tables");
  await expect(page.getByText(/^Kept\./)).toHaveCount(0);
});

test("approving on the trust page never sends a message", async ({ page }) => {
  await page.goto("/trust");
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.locator("dl[aria-live] dd")).toHaveText(["2", "1", "0"]);
});

test("the box at the foot of a page opens the workspace with those words", async ({ page }) => {
  await page.goto("/trust");
  await page.getByLabel("What do you need to get done?").fill("Make a quotation for twenty office chairs");
  await page.getByRole("button", { name: "Start this task" }).click();
  await page.getByRole("checkbox", { name: /I am 18 or older/ }).check();
  await page.getByRole("button", { name: "Try it without an account" }).click();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByLabel("Tell me what you need, in any language")).toHaveValue("Make a quotation for twenty office chairs");
});

test("the home page demo plays and the menus lead somewhere", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Watch demo" }).click();
  await expect(page.locator("#demo").getByText("₹1,06,200", { exact: true })).toBeVisible({ timeout: 8000 });
  await expect(page.locator("#demo").getByText("Approved")).toBeVisible({ timeout: 10_000 }); // about six seconds in
  await page.getByRole("button", { name: "I’ll type up the minutes later." }).click();
  await expect(page.locator("#uses")).toContainText("“Summarise my meeting notes and list the follow-ups”");
  await page.getByRole("tab", { name: "Clarify" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("What is the price of one chair?");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Plan" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#repeats")).toContainText("9 things a week");
  await page.getByRole("switch", { name: /Every day at 19:00/ }).click();
  await expect(page.locator("#repeats")).toContainText("2 things a week");
  await expect(page.getByText(/pricing/i)).toHaveCount(0);
  if (info.project.name === "mobile") return;
  await page.mouse.wheel(0, -3000); // the header returns when you scroll up
  await page.getByRole("button", { name: "Resources" }).click();
  await page.getByRole("link", { name: "Questions and answers" }).click();
  await expect(page).toHaveURL(/\/trust#questions$/);
});

test("a lost answer is asked for again without doing the work twice", async ({ page }) => {
  await enter(page, "/tasks");
  let drops = 1;
  await page.route("**/api/tasks", async (route) => {
    if (route.request().method() !== "POST" || !drops--) return route.continue();
    await route.fetch(); // the server does the work, but the answer never arrives
    await route.abort();
  });
  await page.getByRole("button", { name: "Add task" }).first().click();
  await page.getByLabel("Title").fill("Call the supplier");
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page.getByText("Call the supplier").first()).toBeVisible();
  expect(await page.evaluate(async () => (await (await fetch("/api/tasks")).json()).length)).toBe(1);
});

test("you can take your data with you", async ({ page }) => {
  await enter(page, "/settings");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download my data" }).click()]);
  expect(download.suggestedFilename()).toBe("saksham-my-data.zip");
  await page.getByRole("button", { name: "Sign out on every device" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in/);
});

test("every section of the site fits one screen", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "phones scroll normally");
  for (const [width, height] of [[1280, 640], [1500, 620], [1440, 760], [1920, 950], [2560, 1300], [1530, 1090]]) {
    await page.setViewportSize({ width, height });
    for (const path of ["/", "/how-it-works", "/use-cases", "/languages", "/trust"]) {
      await page.goto(path);
      const tall = await page.locator(".screen").evaluateAll((all) => all.map((e) => {
        const footer = e.classList.contains("screen-end") ? document.querySelector("footer")!.offsetHeight : 0;
        return { name: e.textContent!.slice(0, 40), over: Math.round(e.getBoundingClientRect().height + footer - innerHeight) };
      }).filter((x) => x.over > 1));
      expect(tall, `${path} at ${width} by ${height}`).toEqual([]);
      // A tall window shows more of the page. It must not stretch the parts and leave them empty.
      const longest = await page.locator(".screen").evaluateAll((all) => Math.max(...all.map((e) => e.getBoundingClientRect().height)));
      expect(longest, `${path} at ${width} by ${height}`).toBeLessThan(width * 0.56);
    }
  }
  await page.waitForLoadState("networkidle");
  // One notch of the wheel ends on the next whole section, and one back returns.
  const top = (n: number) => page.locator(".screen").nth(n).evaluate((e) => Math.abs(Math.round(e.getBoundingClientRect().top)));
  await page.mouse.move(20, 300);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => top(1)).toBeLessThan(3);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => top(2)).toBeLessThan(3);
  await page.mouse.wheel(0, -100);
  await expect.poll(() => top(1)).toBeLessThan(3);
});

test("on a tablet the home page puts words beside pictures", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "sets its own window sizes");
  for (const width of [768, 900, 989]) {
    await page.setViewportSize({ width, height: 1024 });
    await page.goto("/");
    const box = async (of: ReturnType<typeof page.locator>) => (await of.boundingBox())!;
    const title = await box(page.locator("main h1")), phone = await box(page.locator("#demo"));
    expect(title.x + title.width, `hero at ${width}`).toBeLessThanOrEqual(phone.x);
    expect(phone.y, `hero at ${width}`).toBeLessThan(title.y);
    await expect(page.getByRole("link", { name: /Understand documents/ })).toBeHidden();
    const what = await box(page.locator("#product h2")), laptop = await box(page.getByRole("img", { name: /A laptop/ }));
    expect(what.x + what.width, `laptop at ${width}`).toBeLessThanOrEqual(laptop.x);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("on a phone the two buttons at the top share one line", async ({ page }, info) => {
  test.skip(info.project.name === "desktop", "for phones");
  for (const width of [440, 412, 390, 380, 360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const main = page.locator("main"), start = (await main.getByRole("link", { name: "Get started free" }).first().boundingBox())!, demo = (await main.getByRole("button", { name: "Watch demo" }).boundingBox())!;
    expect(Math.abs(start.y - demo.y), `at ${width}`).toBeLessThan(2);
    expect(Math.abs(start.height - demo.height), `at ${width}`).toBeLessThan(2);
    expect(start.x + start.width, `at ${width}`).toBeLessThan(demo.x);
    expect(demo.x + demo.width, `at ${width}`).toBeLessThanOrEqual(width - 16);
    expect((await page.locator("header .btn-main").boundingBox())!.height, `top button at ${width}`).toBeLessThan(48);
    expect((await page.getByRole("button", { name: "Open menu" }).boundingBox().then((b) => b!.x + b!.width)), `menu at ${width}`).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `at ${width}`).toBeLessThanOrEqual(0);
  }
});

test("on a narrow phone the cards reach from side to side", async ({ page }, info) => {
  test.skip(info.project.name === "desktop", "for phones");
  for (const width of [380, 320]) for (const path of ["/", "/how-it-works", "/use-cases", "/languages", "/trust"]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(path);
    const wrong = await page.locator("main :is(.paper, .glow-card, [class*=rounded-2xl], [class*=rounded-xl])").evaluateAll((all) => all.filter((e) => !e.closest("#demo") && e.getBoundingClientRect().width > innerWidth * 0.6).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(innerWidth - r.right)]; }).filter(([left, right]) => left > 24 || right > 24 || left < 0 || right < 0));
    expect(wrong, `${path} at ${width}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
  }
});

test("above tablet size the phone stands between its cards", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "sets its own window sizes");
  for (const width of [990, 1023, 1024, 1104, 1105, 1200, 1270, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const box = async (of: ReturnType<typeof page.locator>) => (await of.boundingBox())!;
    const phone = await box(page.locator("#demo")), left = await box(page.getByRole("link", { name: /Understand documents/ })), right = await box(page.getByRole("link", { name: /Multilingual assistant/ }));
    const title = page.locator("main h1"), words = await box(title);
    expect(words.x + words.width, `heading at ${width}`).toBeLessThanOrEqual(left.x + 4);
    expect(left.x + left.width, `left cards at ${width}`).toBeLessThan(phone.x + 10);
    expect(right.x, `right cards at ${width}`).toBeGreaterThan(phone.x + phone.width - 10);
    expect(right.x + right.width, `right edge at ${width}`).toBeLessThanOrEqual(width);
    expect(await title.evaluate((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))), `heading lines at ${width}`).toBe(2);
    const start = await box(page.locator("main").getByRole("link", { name: "Get started free" }).first()), demo = await box(page.getByRole("button", { name: "Watch demo" }));
    expect(Math.abs(start.y - demo.y), `buttons at ${width}`).toBeLessThan(2);
  }
});

test("in a small window the whole phone is seen at once, and the closing band stays in one row", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "sets its own window sizes");
  for (const [width, height] of [[960, 766], [768, 610], [640, 560], [600, 640], [390, 844], [360, 640]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const phone = (await page.locator("#demo").boundingBox())!, ring = (await page.locator("#demo > svg").boundingBox())!;
    // Beside the words it is seen without scrolling. Under them, on a phone, it still fits the window.
    expect(ring.y + ring.height - (width < 640 ? phone.y : 0), `phone at ${width}`).toBeLessThanOrEqual(height);
    const lists = await page.locator("footer nav").evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.width)].join(); }));
    expect(new Set(lists).size, `footer lists at ${width}`).toBe(1);
    const band = page.locator(".screen-band");
    const words = (await band.locator("h2").boundingBox())!, button = (await band.getByRole("link").boundingBox())!;
    expect(words.x + words.width, `band at ${width}`).toBeLessThanOrEqual(button.x);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("links open a page at its top, and the wheel moves the app without a jump", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "there is no wheel on a phone");
  await page.setViewportSize({ width: 1500, height: 700 });
  await page.goto("/");
  await page.getByRole("link", { name: "23 languages", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Think in yours." })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole("link", { name: "Get started free" }).first().click();
  await page.getByRole("checkbox", { name: /I am 18 or older/ }).check();
  await page.getByRole("button", { name: "Try it without an account" }).click();
  await page.getByRole("button", { name: "Skip" }).click();
  // The public pages scale their text to the window. The app must not inherit that.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe("16px");
  await page.goto("/templates");
  await expect(page.locator("main h1").first()).toBeVisible();
  await page.mouse.move(900, 500);
  await page.evaluate(() => { const w = window as unknown as { path: number[] }; w.path = []; addEventListener("scroll", () => w.path.push(scrollY)); });
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(200);
  const path = await page.evaluate(() => (window as unknown as { path: number[] }).path);
  expect(path.length).toBeGreaterThan(8);
  expect(path.every((y, i) => !i || y >= path[i - 1])).toBe(true);
});

for (const path of ["/", "/how-it-works", "/use-cases", "/languages", "/trust"]) test(`every picture on ${path} loads`, async ({ page }) => {
  await page.goto(path);
  for (const picture of await page.locator("main img").all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth), { timeout: 10_000 }).toBeGreaterThan(0);
  }
});
