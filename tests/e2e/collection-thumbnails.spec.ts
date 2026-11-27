import { expect, test } from "@playwright/test";

test("the same category tiles fit the mobile, tablet and desktop grids", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/");
  const section = page.getByRole("region", { name: "Shop by category", exact: true });
  const cards = section.getByRole("link");
  const image = section.locator("img").first();
  await expect(section).toBeVisible();
  await expect(image).toHaveAttribute("loading", "lazy");
  const source = await image.evaluate((element: HTMLImageElement) => element.src);

  for (const width of [320, 390, 768, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const columns = width < 768 ? 3 : width < 1280 ? 4 : 6;
    const rows = await cards.evaluateAll((tiles) => {
      const rowSizes = new Map<number, number>();
      for (const tile of tiles) {
        const top = tile.getBoundingClientRect().top;
        rowSizes.set(top, (rowSizes.get(top) ?? 0) + 1);
      }
      return [...rowSizes.values()];
    });
    expect(rows[0]).toBe(columns);
    expect(rows).toHaveLength(Math.ceil(await cards.count() / columns));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    await expect(image).toHaveCSS("object-fit", "cover");
    await expect(image).toHaveCSS("object-position", "50% 50%");
    expect(await image.evaluate((element: HTMLImageElement) => element.src)).toBe(source);
    const frame = (await image.locator("..").boundingBox())!;
    const imageBox = (await image.boundingBox())!;
    const imageCard = (await image.locator("xpath=ancestor::a").boundingBox())!;
    expect(frame.width).toBeCloseTo(frame.height, 0);
    expect(frame.width).toBeCloseTo(imageCard.width, 0);
    expect(imageBox).toEqual(frame);
    await expect(cards.first()).toHaveCSS("font-size", width < 768 ? "14px" : "16px");
  }

  await expect(section.getByText("Explore collection")).toHaveCount(0);
  await page.getByRole("button", { name: "Switch language to Telugu" }).click();
  await expect(page.getByRole("heading", { name: "వర్గాల వారీగా చూడండి" })).toBeVisible();
  await page.getByRole("button", { name: "Switch language to English" }).click();
  const category = cards.first();
  const href = (await category.getAttribute("href"))!;
  expect(href).toMatch(/^\/shop\?category=/);
  await category.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(category).toBeFocused();
  await expect(category).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === href, { timeout: 35_000 });
});
