import { expect, test } from "@playwright/test";

test("storefront renders without horizontal overflow on mobile 360px (T34)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const header = page.getByRole("banner");
  const wordmark = header.getByRole("link", { name: /^Sridevi Collections, / });
  await expect(wordmark.getByText("SRIDEVI", { exact: true })).toBeVisible();
  await expect(wordmark).toHaveText(/^SRIDEVI\s*COLLECTIONS$/);
  const footer = page.getByRole("contentinfo");
  const bottomMenu = page.getByRole("navigation", { name: "Customer mobile navigation" });
  await expect(bottomMenu.getByRole("link", { name: "Categories", exact: true })).toHaveAttribute("href", "/shop?view=categories");
  await expect(bottomMenu.getByRole("link", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
  const mapLink = footer.locator('a[href^="https://www.google.com/maps/"]');
  await expect(mapLink).toBeVisible();
  const mapUrl = new URL(await mapLink.getAttribute("href") ?? "");
  expect(mapUrl.searchParams.get("query")).toBe((await mapLink.textContent())?.trim());
  await expect(footer).toHaveCSS("padding-bottom", "57px");
  await expect(bottomMenu).toHaveCSS("height", "57px");
  expect(await footer.evaluate((element) => getComputedStyle(element).backgroundColor))
    .toBe(await bottomMenu.evaluate((element) => getComputedStyle(element).backgroundColor));
  await expect(footer.getByRole("link", { name: /^Sridevi Collections, / })).toHaveText(/^SRIDEVI\s*COLLECTIONS$/);
  await expect(footer.getByText("Browse products from Sridevi Collections and order on WhatsApp.", { exact: true })).toBeVisible();
  await expect(footer.locator('iframe[title^="Google Maps"]')).toHaveAttribute("src", /^https:\/\/www\.google\.com\/maps\?q=.+&output=embed$/);
  await expect(footer.getByText("Main", { exact: true })).toHaveCount(0);
  await expect(footer.getByText("Collections", { exact: true })).toHaveCount(0);
  const loadedFont = await page.evaluate(async () =>
    (await document.fonts.load('600 28px "Bodoni Moda"', "SRIDEVI")).some((font) => font.status === "loaded"),
  );
  expect(loadedFont).toBe(true);
  await expect(wordmark.getByText("SRIDEVI", { exact: true })).toHaveCSS("font-weight", "600");
  const headline = "Gifts for Every Occasion";
  await expect(page.getByRole("heading", { level: 1, name: headline })).toBeVisible();
  const hero = page.getByRole("region", { name: headline });
  await expect(hero.getByText("Shop gifts, accessories, and things you use every day.", { exact: true })).toBeVisible();
  await expect(hero.getByRole("link", { name: "Browse Shop" })).toHaveAttribute("href", "/shop");
  await expect(hero.getByText(/Govindapuram/i)).toHaveCount(0);
  await expect(header.getByText("Shop gifts, accessories, and things you use every day.", { exact: true })).toHaveCount(0);
  await expect(header.getByRole("link", { name: /cart/i })).toHaveCount(0);
  const mobileMenu = page.getByRole("navigation", { name: "Customer mobile navigation" });
  await expect(mobileMenu.getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/shop");
  await expect(mobileMenu.getByRole("link", { name: /^Cart/ })).toBeVisible();

  const hasOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(hasOverflow).toBe(false);
  await expect.poll(async () => (await hero.boundingBox())?.height ?? 0).toBeLessThan(360);
  await page.setViewportSize({ width: 1536, height: 900 });
  await expect.poll(async () => (await hero.boundingBox())?.height).toBe(384);
  await expect.poll(() => hero.getByRole("heading", { level: 1 }).evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return new Set(Array.from(range.getClientRects(), (rect) => rect.top)).size;
  })).toBeLessThanOrEqual(2);
  await page.getByRole("button", { name: "Switch language to Telugu" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "ప్రతి సందర్భానికీ బహుమతులు" })).toHaveAttribute("lang", "te");
  await page.getByRole("button", { name: "Switch language to English" }).click();
  await expect(page.getByRole("heading", { level: 1, name: headline })).toHaveAttribute("lang", "en");
});

test("shop typography scales from phone to desktop", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/shop");
  const countLabel = page.getByText(/Showing \d+ of \d+ products/);
  const fontSizes = async () => Promise.all([countLabel].map((element) =>
    element.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize)),
  ));
  await expect(countLabel).toBeVisible();
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  const phoneSizes = await fontSizes();
  for (const width of [768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const sizes = await fontSizes();
    sizes.forEach((size, index) => expect(size).toBeGreaterThanOrEqual(phoneSizes[index]));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("cart page shows empty state when no items added", async ({ page }) => {
  await page.goto("/cart");
  await expect(page.getByText("Your cart is empty")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
});

test("mobile shopping navigation fits 320–430px in English and Telugu", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto("/shop");
  await expect(page.locator("#catalogue")).toBeVisible({ timeout: 20_000 });
  const nav = page.getByRole("navigation", { name: "Customer mobile navigation" });
  const header = page.getByRole("banner");
  for (const locale of ["en", "te"]) {
    if (locale === "te") await header.getByRole("button", { name: "Switch language to Telugu" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 812 });
      await expect(header.getByRole("searchbox")).toBeVisible();
      expect((await header.getByRole("searchbox").boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await expect(nav.getByRole("link", { name: locale === "en" ? "Shop" : "షాప్" })).toHaveAttribute("aria-current", "page");
      const dimensions = await nav.evaluate((element) => ({
        viewport: document.documentElement.clientWidth,
        page: document.documentElement.scrollWidth,
        targets: Array.from(element.querySelectorAll("a"), (link) => ({
          width: link.clientWidth,
          height: link.clientHeight,
          fits: link.scrollWidth <= link.clientWidth,
        })),
      }));
      expect(dimensions.page).toBe(dimensions.viewport);
      expect(dimensions.targets.every(({ width, height, fits }) => width >= 44 && height >= 44 && fits)).toBe(true);
    }
  }
  const lastCard = page.locator("#catalogue article").last();
  if (await lastCard.count()) {
    const lastAction = lastCard.getByRole("button").last();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const bottomBar = await nav.boundingBox();
    const actionBox = await lastAction.boundingBox();
    expect(actionBox!.y + actionBox!.height).toBeLessThanOrEqual(bottomBar!.y);
  }
  await nav.getByRole("link", { name: "వర్గాలు", exact: true }).click();
  await expect(page).toHaveURL(/\/shop\?view=categories$/, { timeout: 15_000 });
  await expect(nav.getByRole("link", { name: "వర్గాలు", exact: true })).toHaveAttribute("aria-current", "page", { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "వర్గాల వారీగా చూడండి" })).toBeVisible({ timeout: 15_000 });
  const search = header.getByRole("searchbox");
  await search.fill("bouquet");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/shop\?search=bouquet$/);
});

test("mobile cart keeps checkout and quantity controls clear of the bottom bar", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => {
    localStorage.setItem("slc-cart-v1", JSON.stringify({
      items: [{ variantId: "test-variant", productId: "test-product", quantity: 1 }],
      couponCode: null,
    }));
  });
  await page.route("**/api/v1/cart/validate", async (route) => {
    const quantity = route.request().postDataJSON().items[0].quantity;
    await route.fulfill({ json: { success: true, data: {
      issues: [], totalSavings: 0,
      pricing: { subtotalAfterAutomaticDiscount: 99 * quantity, finalSubtotal: 99 * quantity, couponDiscountTotal: 0 },
      lineDetails: [{
        variantId: "test-variant", productId: "test-product", productName: "Artificial Flower Bouquet",
        variantName: "Standard", quantity, thumbnailUrl: null, originalUnitPrice: null,
        effectiveUnitPrice: 99, sellingUnitPrice: 99, discountPercent: 0, savingsAmount: 0, lineTotal: 99 * quantity,
      }],
    } } });
  });
  await page.goto("/cart");
  const increment = page.getByRole("button", { name: "Increase quantity of Artificial Flower Bouquet" });
  await expect(increment).toBeVisible();
  expect((await increment.boundingBox())?.width).toBeGreaterThanOrEqual(44);
  await increment.click();
  const action = page.locator('main a[href="/checkout"]');
  await expect(action).toBeVisible();
  await expect(action.locator("..")).toContainText("₹198");
  await expect(page.getByRole("navigation", { name: "Customer mobile navigation" }).getByRole("link", { name: /Cart/ })).toHaveAttribute("aria-current", "page");
  for (const locale of ["en", "te"]) {
    if (locale === "te") await page.getByRole("button", { name: "Switch language to Telugu" }).click();
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 700 });
      const nav = await page.getByRole("navigation", { name: "Customer mobile navigation" }).boundingBox();
      const checkout = await action.boundingBox();
      expect(checkout!.y + checkout!.height).toBeLessThanOrEqual(nav!.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  }
});

test("guest access to /admin redirects to /admin/login (T01)", async ({
  page,
}) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("guest API calls to admin endpoints return 401 (T01 / T26)", async ({
  request,
}) => {
  const meRes = await request.get("/api/v1/admin/me");
  expect(meRes.status()).toBe(401);

  const qrRes = await request.get("/api/v1/admin/settings/payment-qr");
  expect(qrRes.status()).toBe(401);
});
