import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";

async function openCard(
  page: Page,
  photos: { id: string; caption: string }[],
  message = "Happy new year!",
) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const photo = photos.find((p) => path === "/api/media/" + p.id);
    if (photo)
      return route.fulfill({
        path: "public/assets/" + photo.id + ".webp",
        contentType: "image/webp",
      });
    if (path.endsWith("/memory"))
      return route.fulfill({
        json: { name: "Aria", message, photos },
      });
    if (path.endsWith("/exchange"))
      return route.fulfill({ json: { ok: true } });
    return route.fulfill({
      json: { creator: "Mira", theme: "midnight", greeting: "Welcome" },
    });
  });
  await page.goto("/m/abcdefghijklmnop#invite=fixture");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Save or share image");
  const card = page.locator(".card");
  await expect(card.locator("figure")).toHaveCount(photos.length);
  await page.evaluate(() => document.fonts.ready);
  await page
    .locator(".card img")
    .evaluateAll((images) =>
      Promise.all(images.map((img) => (img as HTMLImageElement).decode())),
    );
  return { card, click };
}
test("exports a three-photo keepsake with matching captions and optional names", async ({
  page,
}, info) => {
  const photos = [
    { id: "jar", caption: "Little moments" },
    { id: "lantern", caption: "Our first wish" },
    { id: "landscape", caption: "That evening by the lake" },
  ];
  const { card, click } = await openCard(page, photos);
  await expect(card.locator("figcaption")).toHaveText(
    photos.map((p) => p.caption),
  );
  await page.screenshot({ path: info.outputPath("editor.jpg") });
  for (const [format, height] of [
    ["Story", 1920],
    ["Square", 1080],
  ] as const) {
    await click(format);
    const download = page.waitForEvent("download");
    await click("Download PNG");
    const path = info.outputPath(format + ".png");
    await (await download).saveAs(path);
    const meta = await sharp(path).metadata();
    expect([meta.width, meta.height]).toEqual([1080, height]);
    expect(
      await card.evaluate((node) => node.scrollHeight <= node.clientHeight + 1),
    ).toBe(true);
  }
  await click("Story");
  await click("Include photo 2");
  await expect(card.locator("figcaption")).toHaveText([
    "Little moments",
    "That evening by the lake",
  ]);
  await click("Minimal");
  await expect(card).toHaveAttribute("data-frame", "minimal");
  await page.getByLabel("Include captions").uncheck();
  await page.getByLabel("Include names").uncheck();
  await expect(card.locator("figcaption")).toHaveCount(0);
  await expect(card).not.toContainText(/Mira|Aria/);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("button", { name: "Download PNG" }),
  ).toBeInViewport();
  await page.screenshot({ path: info.outputPath("mobile.jpg") });
});

test("portrait prints keep their aspect ratio and caption privacy", async ({
  page,
}, info) => {
  const { card, click } = await openCard(
    page,
    [
      { id: "jar", caption: "Our favourite memory from last winter" },
      { id: "lantern", caption: "That little light in the sky" },
      {
        id: "unlit",
        caption: "Wishes for next year #invite=private #backup=private ABCD234",
      },
    ],
    "To another year of long drives and late night talks.",
  );
  await expect(card).not.toContainText(/private|ABCD234/);
  for (const format of ["Story", "Square"]) {
    await click(format);
    await expect
      .poll(() =>
        card.evaluate((node) => node.scrollHeight - node.clientHeight),
      )
      .toBeLessThanOrEqual(1);
    await card.screenshot({ path: info.outputPath(format + ".png") });
    const photosFit = await card.locator("figure img").evaluateAll((images) =>
      images.every((element) => {
        const img = element as HTMLImageElement;
        const frame = img.parentElement!;
        return (
          Math.abs(
            img.clientWidth -
              (img.clientHeight * img.naturalWidth) / img.naturalHeight,
          ) < 2 && frame.clientWidth - img.clientWidth <= 9
        );
      }),
    );
    expect(photosFit).toBe(true);
  }
});
