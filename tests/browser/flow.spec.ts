import { test, expect, Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import sharp from "sharp";
const shots = "screenshots";
mkdirSync(shots, { recursive: true });
async function picture(page: Page, name: string, fullPage = true) {
  if (process.env.E2E_SCREENSHOTS === "off") return;
  await page.screenshot({
    path: shots + "/" + name + ".jpg",
    quality: 86,
    fullPage,
  });
}
async function inspect(page: Page, name: string) {
  await page.waitForTimeout(600);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.waitForTimeout(160);
    await picture(page, name + "-" + width);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
}
test("layout across screen sizes and audio controls", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Memora");
  await page.waitForTimeout(1300);
  for (const [width, height] of [
    [320, 640],
    [360, 800],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await expect(page.getByText("Open My Memora")).toBeInViewport();
    await picture(page, "landing-" + width, false);
  }
  await page.getByLabel("Play music").click();
  await expect(page.getByLabel("Mute music")).toBeVisible();
  await page.getByLabel("Mute music").click();
});
test("three photos per person and laptop layout", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/create");
  await expect(page.locator(".wizard .sceneTransition")).toHaveCSS(
    "opacity",
    "1",
  );
  await page.getByLabel("Your name").fill("Mira");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const fits = async () => {
    await page.evaluate(() => document.fonts.ready);
    await expect
      .poll(
        () =>
          page.evaluate(() => [
            document.documentElement.scrollWidth - innerWidth,
            document.documentElement.scrollHeight - innerHeight,
          ]),
        { timeout: 5000 },
      )
      .toEqual([0, 0]);
  };
  await fits();
  await click("Choose a theme");
  await click("Add people");
  await click("Add a person");
  await page.getByLabel("Full name").fill("Dev");
  await page
    .getByLabel("Personal New Year message")
    .fill(
      "Happy New Year! Here's to another year of trips and late-night talks.",
    );
  await page.getByLabel("Special memory").fill("That evening by the lake");
  await page.getByLabel("Inside joke").fill("One more sunset!");
  const picker = page.getByLabel("Add photos");
  const files = ["landscape", "envelope", "flowers-small"].map(
    (name) => "public/assets/" + name + ".webp",
  );
  let uploads = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/media"))
      uploads++;
  });
  await picker.setInputFiles([...files, files[0]]);
  await expect(page.locator(".photos").getByRole("alert")).toContainText(
    "up to 3",
  );
  expect(uploads).toBe(0);
  await picker.setInputFiles(files);
  await expect(page.getByLabel("Caption 3")).toBeVisible();
  await expect(picker).toHaveCount(0);
  expect(uploads).toBe(3);
  await page.getByLabel("Caption 1").fill("The lake");
  for (const [width, height] of [
    [1024, 768],
    [1280, 600],
    [1280, 720],
    [1366, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    if (width === 1280)
      await page.screenshot({
        path: test.info().outputPath("person.jpg"),
        fullPage: true,
      });
    await fits();
    await expect(
      page.getByRole("button", { name: "Add to jar" }),
    ).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  await click("Add to jar");
  await click("Preview");
  await expect(page.locator(".gallery img")).toHaveCount(3);
  await page.screenshot({
    path: test.info().outputPath("preview.jpg"),
    fullPage: true,
  });
  await fits();
  await click("Back");
  await click("Edit Dev");
  await page.getByLabel("Remove photo").first().click();
  await expect(picker).toBeAttached();
});
test("publish, recover, reveal, release, unlock, share, edit, revoke and delete", async ({
  page,
  browser,
  baseURL,
}) => {
  const errs: string[] = [];
  const observe = (p: Page) => {
    p.on("pageerror", (e) => {
      errs.push(e.message.slice(0, 120));
    });
    p.on("response", (r) => {
      if (r.status() >= 400)
        console.log("HTTP", r.status(), new URL(r.url()).pathname);
    });
  };
  observe(page);
  const click = (p: Page, name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  const mobile = { width: 390, height: 844 };
  await page.setViewportSize(mobile);
  await page.goto("/create");
  await page.getByLabel("Your name").fill("Mira");
  await page.getByLabel("Jar title").fill("A year in little moments");
  await inspect(page, "wizard");
  await click(page, "Choose a theme");
  await expect(page.getByText("Choose your sky")).toBeVisible();
  await inspect(page, "themes");
  await click(page, "Pink Dreams");
  await click(page, "Midnight Magic");
  await click(page, "Add people");
  await click(page, "Add a person");
  await page.getByLabel("Full name").fill("Ananya Rao");
  await page.getByLabel("Nickname").fill("Anu");
  await page.getByLabel("Mobile number").fill("9876543210");
  await page
    .getByLabel("Personal New Year message")
    .fill(
      "Here’s to finding another secret lake, taking the long road home and laughing all the way. Happy New Year!",
    );
  await page
    .getByLabel("Add photos")
    .setInputFiles([
      "public/assets/landscape.webp",
      "public/assets/envelope.webp",
    ]);
  await expect(page.getByLabel("Caption 2")).toBeVisible();
  await page.getByLabel("Move earlier").last().click();
  await page.getByLabel("Remove photo").first().click();
  await page.getByLabel("Caption 1").fill("Our evening by the lake");
  await page
    .getByLabel("Special memory")
    .fill("Remember when the whole sky turned pink?");
  await inspect(page, "person");
  await click(page, "Add to jar");
  await click(page, "Add another person");
  await page.getByLabel("Full name").fill("Ari");
  await page.getByLabel("Personal New Year message").fill("For Ari only");
  await click(page, "Add to jar");
  await click(page, "Preview");
  await expect(page.getByText("Our evening by the lake")).toBeVisible();
  await page.getByLabel("Preview as").selectOption("1");
  await expect(page.getByText("For Ari only")).toBeVisible();
  await click(page, "Continue");
  await click(page, "Publish Memora");
  await expect(page.getByText("Your Memora is live")).toBeVisible();
  const code = await page.locator("code").innerText();
  expect(code).toMatch(/^[A-HJ-NP-Z]{4}[2-9]{3}$/);
  const backupDownload = page.waitForEvent("download");
  await click(page, "Download backup");
  const backup = readFileSync(await (await backupDownload).path(), "utf8");
  const recoveryLink = backup
    .split("\n")
    .find((line) => line.includes("/recover#backup="))!;
  expect(recoveryLink.startsWith(baseURL + "/recover#backup=")).toBe(true);
  expect(backup.includes("\n" + code + "\n")).toBe(true);
  const url = await page.getByLabel("Public link").inputValue();
  const slug = url.split("/").pop()!;
  expect(url).not.toContain("MEM-");
  expect(url.includes(code) || url.includes("#backup=")).toBe(false);
  await click(page, "QR code");
  await expect(
    page.locator("svg").filter({ hasText: "Public Memora link" }),
  ).toBeVisible();
  // Hide the one-time credential in test evidence.
  await page.locator("code").evaluate((e) => (e.textContent = "•••••••"));
  await inspect(page, "published");
  await page.getByText("Open dashboard & invitations").click();
  await expect(page.getByText("Private invitations")).toBeVisible();
  await expect(page.getByText("Not yet viewed", { exact: false })).toHaveCount(
    2,
  );
  await inspect(page, "dashboard");
  await page.getByText("Access & settings").click();
  await click(page, "Log out of this jar");
  await page.waitForURL("**/recover");
  await page.getByLabel("Private recovery code").fill(code.toLowerCase());
  await click(page, "Open dashboard");
  await expect(page.getByText("Private invitations")).toBeVisible();
  const otherDevice = await browser.newPage({ viewport: mobile });
  await otherDevice.goto(recoveryLink);
  await expect(otherDevice.getByText(/Private backup loaded/)).toBeVisible();
  expect(otherDevice.url()).toBe(baseURL + "/recover");
  await otherDevice.getByLabel("Private recovery code").fill(code);
  await click(otherDevice, "Open dashboard");
  await expect(otherDevice.getByText("Private invitations")).toBeVisible();
  await otherDevice.close();
  await page.getByRole("button", { name: /Ananya Rao/ }).click();
  const wa = await page
    .getByRole("dialog")
    .getByRole("link", { name: "WhatsApp" })
    .getAttribute("href");
  expect(wa?.startsWith("https://wa.me/919876543210?text=")).toBe(true);
  expect(decodeURIComponent(wa || "").includes("#invite=")).toBe(true);
  await page.getByLabel("Close").click();
  await page.getByRole("button", { name: /Ari Not/ }).click();
  const privateLink = await page.locator("dialog input").inputValue();
  await page.getByLabel("Close").click();
  const guest = await browser.newPage({ viewport: mobile });
  observe(guest);
  await guest.goto(url);
  await expect(guest.getByText("Unlock My Memory")).toBeVisible();
  await inspect(guest, "verify");
  await guest.getByLabel("Your name").fill("  aNu  ");
  await guest.getByLabel("Last four").fill("3210");
  await click(guest, "Unlock My Memory");
  await expect(guest.locator(".openingScene")).toBeVisible();
  await guest.waitForTimeout(930);
  await picture(guest, "opening-390", false);
  await guest.setViewportSize({ width: 1440, height: 900 });
  await picture(guest, "opening-1440", false);
  await expect(guest.getByText("Our evening by the lake")).toBeVisible();
  await expect(guest.getByText("For Ari only")).toHaveCount(0);
  await guest.waitForTimeout(850);
  await inspect(guest, "memory");
  async function card(p: Page, kind: string) {
    await click(p, "Save or share image");
    await expect(p.locator(".card")).toBeVisible();
    await expect(p.locator(".preview")).toBeVisible();
    await inspect(p, "card-" + kind);
    for (const [label, h] of [
      ["Story", 1920],
      ["Square", 1080],
    ] as const) {
      await click(p, label);
      await expect(p.locator(".card")).not.toContainText(
        /MEM-|#invite|9876543210/,
      );
      const download = p.waitForEvent("download", { timeout: 90000 });
      await click(p, "Download PNG");
      const path =
        process.env.E2E_SCREENSHOTS === "off"
          ? test.info().outputPath(kind + "-" + label + ".png")
          : shots + "/" + kind + "-" + label + ".png";
      await (await download).saveAs(path);
      const meta = await sharp(path).metadata();
      expect([meta.width, meta.height]).toEqual([1080, h]);
    }
    await p
      .getByRole("dialog", { name: "Greeting card" })
      .getByLabel("Close")
      .click();
  }
  await card(guest, "memory");
  await click(guest, "Leave a Wish");
  await guest
    .getByLabel("Your wish")
    .fill("May there always be a light waiting for you by the lake.");
  await click(guest, "Soft rose");
  await inspect(guest, "wish");
  await click(guest, "Light & Release My Lantern");
  await expect(guest.locator(".flyingLantern")).toBeVisible();
  await guest.waitForTimeout(350);
  await picture(guest, "ignition-390", false);
  await guest.setViewportSize({ width: 1440, height: 900 });
  await picture(guest, "ignition-1440", false);
  await guest.waitForTimeout(1400);
  await picture(guest, "release-1440", false);
  await guest.setViewportSize(mobile);
  await picture(guest, "release-390", false);
  await expect(
    guest.getByText("Your wish is now part of the sky."),
  ).toBeVisible();
  await guest.goto(privateLink);
  await expect(guest.getByText("For Ari only")).toBeVisible();
  expect(guest.url() === url).toBe(true);
  await guest.close();
  const uri = process.env.E2E_URL
    ? "mongodb://127.0.0.1:27849/memora"
    : readFileSync(".local/e2e-uri", "utf8");
  if (
    !uri.startsWith("mongodb://127.0.0.1:") ||
    !url.startsWith(baseURL! + "/m/")
  )
    throw Error("Fixture required");
  const client = await MongoClient.connect(uri);
  try {
    const fixtures = client.db("memora").collection("memoras");
    const when = async (delta: number) => {
      expect(
        (
          await fixtures.updateOne(
            { slug, creator: "Mira" },
            { $set: { unlockAt: new Date(Date.now() + delta) } },
          )
        ).matchedCount,
      ).toBe(1);
    };
    await when(120000);
    await page.reload();
    await click(page, "Open Wish Sky");
    await inspect(page, "sky");
    await click(page, "Lantern 1");
    await expect(
      page.getByText("This little light is waiting for midnight."),
    ).toBeVisible();
    await inspect(page, "locked");
    await page.getByLabel("Close").click();
    await when(16000);
    await page.reload();
    await click(page, "Open Wish Sky");
    await expect(page.locator(".celebration")).toBeVisible({ timeout: 35000 });
    await page.locator(".celebration").click();
    await click(page, "List lanterns");
    await page.getByText("Lantern 1 · Soft rose").click();
    await expect(
      page.getByText("May there always be a light", { exact: false }),
    ).toBeVisible();
    await page.waitForTimeout(1300);
    await inspect(page, "unlocked");
    await card(page, "wish");
    await page.getByLabel("Close").click();
    await click(page, "My jar");
    await click(page, "Edit jar & people");
    await page.getByLabel("Jar title").fill("Updated jar");
    await click(page, "Choose a theme");
    await click(page, "Add people");
    await click(page, "Edit Ananya Rao");
    await expect(page.getByLabel("Mobile number")).toHaveValue("9876543210");
    await click(page, "Save person");
    await click(page, "Edit Ari");
    await page.getByLabel("Personal New Year message").fill("Edited letter");
    await click(page, "Save person");
    await click(page, "Preview");
    await click(page, "Continue");
    await click(page, "Save changes");
    await expect(page.getByText("Updated jar")).toBeVisible();
    expect(await page.getByLabel("Public link").inputValue()).toBe(url);
    await page.getByRole("button", { name: /Ari Viewed/ }).click();
    page.on("dialog", (d) => d.accept());
    await click(page, "Replace private link");
    await expect
      .poll(
        async () =>
          (await page.locator("dialog input").inputValue()) !== privateLink,
      )
      .toBe(true);
    await page.getByLabel("Close").click();
    await page.getByText("Access & settings").click();
    await click(page, "Delete Memora");
    await page.waitForURL(baseURL + "/");
    expect((await page.request.get("/api/jars/" + slug)).status()).toBe(404);
    expect(errs).toEqual([]);
  } finally {
    await client.close();
  }
});
