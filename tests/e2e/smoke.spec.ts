import { expect, test } from "@playwright/test";

test("announcement stays above the navbar and dismissal survives refresh", async ({ page }) => {
  await page.route("**/api/v1/announcement", (route) => route.fulfill({ json: {
    success: true, data: { announcement: {
      id: "test-campaign", title: "Test promotion", description: "Save on selected gifts", title_te: null,
      description_te: null, starts_at: new Date(Date.now() - 60_000).toISOString(),
      ends_at: new Date(Date.now() + 600_000).toISOString(), show_countdown: true,
      cta_label: "Shop now", cta_label_te: null, cta_href: "/shop", is_dismissible: true, couponCode: "TEST",
    } },
  } }));
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  const announcement = page.getByRole("complementary", { name: "Store announcement" });
  await expect(announcement.getByText("Test promotion")).toBeVisible();
  await expect(announcement.getByRole("link", { name: "Shop now" })).toHaveAttribute("href", "/shop");
  await expect(announcement).toHaveCSS("position", "static");
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const box = (await announcement.boundingBox())!;
    const navbar = (await page.getByRole("banner").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(navbar.y + 1);
    expect(box.width).toBeLessThanOrEqual(width);
  }
  await announcement.getByRole("button", { name: "Dismiss announcement" }).click();
  await page.reload();
  await expect(announcement).toHaveCount(0);
});

test("mobile search focuses, suggests products, clears, and returns focus on close", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("**/api/v1/search-suggestions?*", (route) => route.fulfill({
    json: { success: true, data: { items: [{ id: "test", slug: "gift-box", name: "Gift Box" }] } },
  }));
  await page.goto("/");
  const header = page.getByRole("banner");
  const wordmark = header.getByRole("link", { name: /^Sridevi Collections, / });
  const trigger = header.getByRole("button", { name: "Search products" });
  const language = header.getByRole("button", { name: "Switch language to Telugu" });
  for (const width of [320, 360, 430]) {
    await page.setViewportSize({ width, height: 800 });
    const brandBox = (await wordmark.boundingBox())!;
    const searchBox = (await trigger.boundingBox())!;
    const languageBox = (await language.boundingBox())!;
    expect(brandBox.x).toBe(16);
    expect(brandBox.x + brandBox.width).toBeLessThan(searchBox.x);
    expect(searchBox.x + searchBox.width).toBeLessThan(languageBox.x);
    expect(searchBox.y + searchBox.height / 2).toBeCloseTo(languageBox.y + languageBox.height / 2, 0);
    expect(languageBox.x + languageBox.width).toBe(width - 16);
  }
  await page.setViewportSize({ width: 320, height: 800 });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Search products" });
  const input = dialog.getByRole("searchbox");
  await expect(input).toBeFocused();
  await input.fill("gift");
  await expect(dialog.getByRole("link", { name: "Gift Box" })).toHaveAttribute("href", "/products/gift-box");
  await dialog.getByRole("button", { name: "Clear search" }).click();
  await expect(input).toBeEmpty();
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await input.fill("gift");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/shop\?search=gift$/, { timeout: 15_000 });
  await expect(page.getByRole("banner").getByRole("searchbox")).toHaveValue("gift");
});

test("missing pages offer a way home and show connectivity changes", async ({ page, context }) => {
  const response = await page.goto("/missing-storefront-page-for-test");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
  await context.setOffline(true);
  await expect(page.getByText(/You’re offline/)).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText(/You’re offline/)).toBeHidden();
});

test("the storefront header and checkout heading align at mobile, tablet, and desktop widths", async ({ page }) => {
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/checkout");
    const checkout = page.getByRole("heading", { name: "WhatsApp Checkout" });
    const header = page.getByRole("banner");
    const wordmark = header.getByRole("link", { name: /^Sridevi Collections, / });
    await expect(checkout).toBeVisible();
    await expect(wordmark).toBeVisible();
    const headingBox = (await checkout.boundingBox())!;
    const wordmarkBox = (await wordmark.boundingBox())!;
    if (width < 768) {
      expect(wordmarkBox.x).toBe(16);
    } else {
      const menu = header.getByRole("navigation", { name: "Storefront navigation" });
      const search = header.getByRole("button", { name: "Search products" });
      await expect(menu).toBeVisible();
      await expect(search).toBeVisible();
      const menuBox = (await menu.boundingBox())!;
      const searchBox = (await search.boundingBox())!;
      expect(menuBox.x * 2 + menuBox.width).toBeCloseTo(width, 0);
      expect(wordmarkBox.x + wordmarkBox.width).toBeLessThan(menuBox.x);
      expect(menuBox.x + menuBox.width).toBeLessThan(searchBox.x);
    }
    expect(headingBox.x * 2 + headingBox.width).toBeCloseTo(width, 0);
  }
});

test("footer keeps store details and a short brand line without repeating the navbar logo", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("heading", { name: "Visit our store" })).toBeVisible();
  await expect(footer.getByText("Help", { exact: true })).toBeVisible();
  await expect(footer.getByText("Store information", { exact: true })).toBeVisible();
  await expect(footer.getByText("Browse products from Sridevi Collections and order on WhatsApp.", { exact: true })).toBeVisible();
  await expect(footer.locator('img[src*="main-logo.png"]')).toHaveCount(0);
  await expect(footer.getByRole("link", { name: /^Sridevi Collections, / })).toHaveCount(0);
});

test("storefront renders without horizontal overflow on mobile 360px (T34)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("navigation", { name: "Categories", exact: true, includeHidden: true })).toHaveCount(0);
  const wordmark = header.getByRole("link", { name: /^Sridevi Collections, / });
  await expect(wordmark.getByText("SRIDEVI", { exact: true })).toBeVisible();
  await expect(wordmark).toHaveText(/^SRIDEVI\s*COLLECTIONS$/);
  await expect(wordmark.locator("img")).toHaveAttribute("src", /main-logo\.png/);
  const logoFrame = await wordmark.locator("img").locator("..").boundingBox();
  const wordmarkText = await wordmark.locator(".storefront-wordmark").boundingBox();
  expect(logoFrame!.y + logoFrame!.height / 2).toBeCloseTo(wordmarkText!.y + wordmarkText!.height / 2, 0);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/main-logo.png");
  const footer = page.getByRole("contentinfo");
  const bottomMenu = page.getByRole("navigation", { name: "Customer mobile navigation" });
  await expect(bottomMenu.getByRole("link", { name: "Categories", exact: true })).toHaveAttribute("href", "/shop?view=categories");
  await expect(bottomMenu.getByRole("link", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
  const mapLink = footer.locator('a[href^="https://www.google.com/maps/"]');
  await expect(mapLink).toBeVisible();
  const mapUrl = new URL(await mapLink.getAttribute("href") ?? "");
  expect(mapUrl.searchParams.get("query")).toBe((await footer.locator("address").textContent())?.trim());
  await expect(footer).toHaveCSS("padding-bottom", "57px");
  await expect(bottomMenu).toHaveCSS("height", "57px");
  expect(await footer.evaluate((element) => getComputedStyle(element).backgroundColor))
    .toBe(await bottomMenu.evaluate((element) => getComputedStyle(element).backgroundColor));
  const map = footer.locator('iframe[title^="Google Maps"]');
  await expect(map).toHaveCount(0);
  await expect(footer.getByRole("button", { name: "View store location" })).toHaveCount(0);
  await expect(mapLink.locator("img")).toHaveAttribute("src", "/google-maps.svg");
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
  await expect(hero.getByText("Discover gifts, accessories and everyday essentials.", { exact: true })).toBeVisible();
  await expect(hero.getByRole("link", { name: "Shop now" })).toHaveAttribute("href", "/shop");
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
  const illustration = hero.locator('img[src="/home-hero-illustration.png"]');
  await expect.poll(() => illustration.evaluate((image: HTMLImageElement) => image.currentSrc)).toContain("/home-hero-mobile.webp");
  const phoneWidth = (await illustration.boundingBox())!.width;
  expect(phoneWidth).toBeGreaterThan(110);
  expect((await hero.boundingBox())!.height).toBeLessThanOrEqual(245);
  await page.setViewportSize({ width: 768, height: 900 });
  const tabletWidth = (await illustration.boundingBox())!.width;
  expect(tabletWidth).toBeGreaterThan(phoneWidth);
  await page.setViewportSize({ width: 1536, height: 900 });
  await expect(hero.getByRole("link", { name: "Browse Shop" })).toBeVisible();
  expect((await illustration.boundingBox())!.width).toBeGreaterThan(tabletWidth);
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
    for (const width of [320, 360, 390, 430]) {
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
  await expect(header.getByRole("searchbox")).toHaveCount(0);
  await header.getByRole("button", { name: "ఉత్పత్తులు వెతకండి" }).click();
  const search = page.getByRole("dialog").getByRole("searchbox");
  await expect(search).toBeFocused();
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
