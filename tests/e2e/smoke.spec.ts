import { expect, test } from "@playwright/test";

test("mobile bottom navigation stays mounted across shopping pages", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const navigation = page.getByRole("navigation", { name: "Customer mobile navigation" });
  const original = await navigation.elementHandle();
  for (const [label, url] of [["Shop", "/shop"], ["Categories", "/shop?view=categories"], ["Cart", "/cart"], ["Home", "/"]]) {
    const link = navigation.getByRole("link", { name: label, exact: true });
    await link.click();
    await expect(page).toHaveURL(url);
    await expect(link).toHaveAttribute("aria-current", "page");
    expect(await original.evaluate((element) => element.isConnected)).toBe(true);
  }
});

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
  await expect(announcement).toHaveCSS("background-color", "rgb(243, 229, 226)");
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

test("mobile search focuses, groups thumbnail suggestions, and returns focus on close", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("**/api/v1/search-suggestions?*", (route) => route.fulfill({
    json: { success: true, data: {
      items: [{ id: "test", slug: "gift-box", name: "Gift Box",
        category: { slug: "gift-items", name: "Gift Items" }, thumbnailUrl: "/home-hero-mobile.webp" }],
      collections: [{ id: "gifts", slug: "gift-items", name: "Gift Items", thumbnailUrl: "/home-hero-mobile.webp" }],
    } },
  }));
  await page.goto("/");
  const header = page.getByRole("banner");
  const wordmark = header.getByRole("link", { name: /^Sridevi Collections, / });
  const trigger = header.getByRole("button", { name: "Search products" });
  const language = header.getByRole("button", { name: "Switch language to Telugu" });
  // The loading header is replaced when the storefront's location strip appears.
  await expect(page.getByRole("region", { name: "View store location and pickup details" })).toBeVisible();
  for (const width of [320, 360, 430]) {
    await page.setViewportSize({ width, height: 800 });
    const brandBox = (await wordmark.boundingBox())!;
    const searchBox = (await trigger.boundingBox())!;
    const languageBox = (await language.boundingBox())!;
    const padding = width <= 409 ? 12 : 16;
    expect(brandBox.x).toBe(padding);
    if (width < 363) expect(brandBox.y + brandBox.height).toBeLessThanOrEqual(searchBox.y);
    else expect(brandBox.x + brandBox.width).toBeLessThan(searchBox.x);
    expect(searchBox.x + searchBox.width).toBeLessThan(languageBox.x);
    expect(searchBox.y + searchBox.height / 2).toBeCloseTo(languageBox.y + languageBox.height / 2, 0);
    expect(languageBox.x + languageBox.width).toBe(width - padding);
  }
  await page.setViewportSize({ width: 320, height: 800 });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Search products" });
  const input = dialog.getByRole("searchbox");
  await expect(input).toBeFocused();
  const close = dialog.getByRole("button", { name: "Close search" });
  const closeBox = (await close.boundingBox())!;
  const searchForm = (await input.locator("..").boundingBox())!;
  expect(closeBox.x).toBeGreaterThan(searchForm.x + searchForm.width);
  expect(closeBox.x + closeBox.width).toBe(320 - 16);
  expect(closeBox.width).toBe(44);
  expect(closeBox.height).toBe(44);
  await close.click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await input.fill("g");
  await expect(input).toHaveCSS("outline-style", "none");
  await expect(input.locator("..")).toHaveCSS("outline-width", "2px");
  await expect(input.locator("..")).toHaveCSS("outline-style", "solid");
  const product = dialog.getByRole("list", { name: "Products" }).getByRole("link", { name: /Gift Box/ });
  await expect(product).toHaveAttribute("href", "/products/gift-box");
  await expect(product.locator("img")).toHaveAttribute("src", "/home-hero-mobile.webp");
  const collection = dialog.getByRole("list", { name: "Collections" }).getByRole("link", { name: /Gift Items/ });
  await expect(collection).toHaveAttribute("href", "/shop?category=gift-items");
  await expect(collection.locator("img")).toHaveAttribute("src", "/home-hero-mobile.webp");
  await expect(dialog.getByRole("link", { name: /View all results for/ })).toHaveAttribute("href", "/shop?search=g");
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
  await expect(page.locator("#catalogue")).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  await trigger.click();
  await expect(input).toHaveValue("gift");
  await collection.click();
  await expect(page).toHaveURL(/\/shop\?category=gift-items$/);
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

test("the storefront header and checkout breadcrumb align at mobile, tablet, and desktop widths", async ({ page }) => {
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/checkout");
    const checkout = page.getByRole("navigation", { name: "Breadcrumb" });
    const header = page.getByRole("banner");
    const wordmark = header.getByRole("link", { name: /^Sridevi Collections, / });
    await expect(checkout).toBeVisible();
    await expect(page.getByRole("contentinfo")).toHaveCount(0);
    await expect(wordmark).toBeVisible();
    const breadcrumbBox = (await checkout.boundingBox())!;
    const wordmarkBox = (await wordmark.boundingBox())!;
    if (width < 768) {
      expect(wordmarkBox.x).toBe(12);
    } else {
      const menu = header.getByRole("navigation", { name: "Storefront navigation" });
      const language = header.getByRole("button", { name: "Switch language to Telugu" });
      await expect(menu).toBeVisible();
      await expect(language).toBeVisible();
      const cart = menu.getByRole("link", { name: /^Cart/ });
      await expect(cart).toHaveAttribute("aria-current", "location");
      await expect(cart).toHaveCSS("color", "rgb(153, 20, 77)");
      const menuBox = (await menu.boundingBox())!;
      const languageBox = (await language.boundingBox())!;
      expect(menuBox.x * 2 + menuBox.width).toBeCloseTo(width, 0);
      expect(wordmarkBox.x + wordmarkBox.width).toBeLessThan(menuBox.x);
      expect(menuBox.x + menuBox.width).toBeLessThan(languageBox.x);
    }
    expect(breadcrumbBox.x * 2 + breadcrumbBox.width).toBeCloseTo(width, 0);
  }
});

test("footer keeps store details and a short brand line without repeating the navbar logo", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("heading", { name: "Visit our store" })).toBeVisible();
  const directions = footer.getByRole("link", { name: "Get directions", exact: true });
  const mapIcon = directions.locator("svg.lucide-navigation");
  await expect(mapIcon).toBeVisible();
  await expect(mapIcon).toHaveAttribute("aria-hidden", "true");
  await expect(mapIcon).toHaveCSS("width", "16px");
  await expect(mapIcon).toHaveCSS("fill", "rgb(255, 255, 255)");
  const whatsapp = footer.getByRole("link", { name: "WhatsApp" });
  if (await whatsapp.count()) {
    const whatsappIcon = whatsapp.locator("img");
    await expect(whatsappIcon).toHaveAttribute("src", "/whatsapp.svg");
    await expect(whatsappIcon).toHaveCSS("width", "20px");
    await expect.poll(() => whatsappIcon.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(footer.getByText("Help", { exact: true })).toBeVisible();
  await expect(footer.getByText("Store information", { exact: true })).toBeVisible();
  await expect(footer.getByText("Browse products from Sridevi Collections and order on WhatsApp.", { exact: true })).toBeVisible();
  await expect(footer.locator('img[src*="main-logo."]')).toHaveCount(0);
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
  const wordmarkImage = wordmark.locator('img[src="/sridevi-wordmark.svg"]');
  await expect(wordmarkImage).toBeVisible();
  await expect.poll(() => wordmarkImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const logo = wordmark.locator("picture img");
  await expect(logo).toBeVisible();
  await expect(wordmarkImage).toHaveCSS("width", "155px");
  await expect(logo).toHaveAttribute("src", /main-logo\.[\w-]+\.png/);
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.currentSrc)).toMatch(/main-logo-mobile\.[\w-]+\.png/);
  await expect(logo).toHaveCSS("width", "36px");
  await expect(logo).toHaveCSS("height", "44px");
  await expect(logo).toHaveCSS("object-fit", "contain");
  const logoFrame = await logo.boundingBox();
  const wordmarkText = await wordmarkImage.boundingBox();
  expect(wordmarkText!.width / wordmarkText!.height).toBeCloseTo(180 / 55, 2);
  expect(logoFrame!.y + logoFrame!.height / 2).toBeCloseTo(wordmarkText!.y + wordmarkText!.height / 2, 0);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/store-icon-64.png");
  const footer = page.getByRole("contentinfo");
  const bottomMenu = page.getByRole("navigation", { name: "Customer mobile navigation" });
  await expect(bottomMenu.getByRole("link", { name: "Categories", exact: true })).toHaveAttribute("href", "/shop?view=categories");
  await expect(bottomMenu.getByRole("link", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
  const mapLink = footer.locator('a[href^="https://www.google.com/maps/"]');
  await expect(mapLink).toBeVisible();
  const mapUrl = new URL(await mapLink.getAttribute("href") ?? "");
  expect(mapUrl.searchParams.get("query")).toBe((await footer.locator("address").textContent())?.trim());
  await expect(footer).toHaveCSS("padding-bottom", "64px");
  await expect(bottomMenu).toHaveCSS("height", "64px");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(252, 248, 244)");
  await expect(header).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(footer).toHaveCSS("background-color", "rgb(243, 229, 226)");
  await expect(bottomMenu).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(bottomMenu.getByRole("link", { name: "Home", exact: true })).toHaveCSS("color", "rgb(153, 20, 77)");
  const map = footer.locator('iframe[title^="Google Maps"]');
  await expect(map).toHaveCount(0);
  await expect(footer.getByRole("button", { name: "View store location" })).toHaveCount(0);
  await expect(mapLink.locator("svg.lucide-navigation")).toBeVisible();
  await expect(footer.getByText("Main", { exact: true })).toHaveCount(0);
  await expect(footer.getByText("Collections", { exact: true })).toHaveCount(0);
  const search = header.getByRole("button", { name: "Search products" });
  const language = header.getByRole("button", { name: "Switch language to Telugu" });
  await expect(search.locator("svg")).toHaveCSS("width", "22px");
  await expect(language).toHaveAttribute("lang", "te");
  const headline = "Gifts for Every Occasion";
  await expect(page.getByRole("heading", { level: 1, name: headline })).toHaveCSS("font-size", "30px");
  const hero = page.getByRole("region", { name: headline });
  await expect(hero).toHaveCSS("background-color", "rgb(243, 229, 226)");
  const heroDescription = hero.getByText("Browse products from Sridevi Collections and order on WhatsApp.", { exact: true });
  await expect(heroDescription).toHaveCSS("line-height", "21px");
  await expect(heroDescription).toHaveCSS("color", "rgb(102, 86, 92)");
  const heroButton = hero.getByRole("link", { name: "Shop now" });
  await expect(heroButton).toHaveAttribute("href", "/shop");
  await expect(heroButton).toHaveCSS("background-color", "rgb(153, 20, 77)");
  await expect(heroButton).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(heroButton).toHaveCSS("height", "44px");
  await expect(heroButton).toHaveCSS("font-size", "14px");
  await expect(heroButton).toHaveCSS("font-weight", "600");
  const categoryHeading = page.getByRole("heading", { name: "Shop by category" });
  if (await categoryHeading.count()) {
    await expect(categoryHeading).toHaveCSS("font-size", "20px");
    await expect(categoryHeading.locator("..").getByRole("link").first()).toHaveCSS("font-size", "14px");
  }
  await expect(hero.getByText(/Govindapuram/i)).toHaveCount(0);
  await expect(header.getByText("Shop gifts, accessories, and things you use every day.", { exact: true })).toHaveCount(0);
  await expect(header.getByRole("link", { name: /cart/i })).toHaveCount(0);
  const mobileMenu = page.getByRole("navigation", { name: "Customer mobile navigation" });
  await expect(mobileMenu.getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/shop");
  await expect(mobileMenu.getByRole("link", { name: /^Cart/ })).toBeVisible();
  for (const item of await mobileMenu.getByRole("link").all()) {
    await expect(item).toHaveCSS("font-size", "12px");
    await expect(item.locator("svg")).toHaveCSS("width", "22px");
  }

  for (const width of [320, 360, 480]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const brand = (await wordmark.boundingBox())!;
    const searchButton = (await search.boundingBox())!;
    const languageButton = (await language.boundingBox())!;
    const topBar = (await header.boundingBox())!;
    expect(topBar.height).toBeGreaterThanOrEqual(width < 363 ? 97 : 65);
    expect(topBar.height).toBeLessThan(width < 363 ? 105 : 68);
    const padding = width <= 409 ? 12 : 16;
    expect(brand.x).toBe(padding);
    if (width < 363) expect(brand.y + brand.height).toBeLessThanOrEqual(searchButton.y);
    else expect(brand.x + brand.width).toBeLessThan(searchButton.x);
    for (const target of [brand, searchButton, languageButton]) {
      expect(target.width).toBeGreaterThanOrEqual(44);
      expect(target.height).toBeGreaterThanOrEqual(44);
    }
    expect(languageButton.x + languageButton.width).toBe(width - padding);
  }
  await page.setViewportSize({ width: 360, height: 800 });
  const illustration = hero.locator("picture img");
  await expect.poll(() => illustration.evaluate((image: HTMLImageElement) => image.currentSrc)).toContain("/home-hero-mobile.webp");
  const phoneWidth = (await illustration.boundingBox())!.width;
  expect(phoneWidth).toBeGreaterThan(110);
  expect((await hero.boundingBox())!.height).toBeLessThanOrEqual(265);
  await page.setViewportSize({ width: 768, height: 900 });
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.currentSrc)).toMatch(/main-logo\.[\w-]+\.png/);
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
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(await page.getByRole("heading", { level: 1 }).evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const { right } = element.getBoundingClientRect();
    return Array.from(range.getClientRects()).every((rect) => rect.right <= right + 1);
  })).toBe(true);
  await page.getByRole("button", { name: "Switch language to English" }).click();
  await expect(page.getByRole("heading", { level: 1, name: headline })).toHaveAttribute("lang", "en");
});

test("home selects the mobile artwork and desktop WebP without requesting the original PNG", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const hero = page.getByRole("region", { name: "Gifts for Every Occasion" });
  const image = hero.locator("picture img");
  const source = () => image.evaluate((element: HTMLImageElement) => element.currentSrc);
  await expect.poll(source).toMatch(/\/home-hero-mobile\.webp$/);

  await page.setViewportSize({ width: 1536, height: 900 });
  await expect.poll(source).toMatch(/\/home-hero-desktop-(448|896|1320)\.webp$/);
  await expect(image).toHaveCSS("aspect-ratio", "4 / 3");
  expect(await page.evaluate(() => performance.getEntriesByType("resource")
    .some((entry) => entry.name.endsWith("/home-hero-illustration.png")))).toBe(false);
});

test("shop typography scales from phone to desktop", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/shop");
  const countLabel = page.getByText(/^\d[\d,]* products?$/);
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

test("the storefront aligns its shared container across screen sizes", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  const headerRow = page.getByRole("banner").locator(":scope > div").first();
  const footerRow = page.getByRole("contentinfo").locator(":scope > div").first();

  for (const width of [320, 375, 768, 1024, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    const contentWidth = Math.min(width, 1280);
    for (const row of [headerRow, main, footerRow]) {
      await expect(async () => {
        const box = await row.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.x).toBeCloseTo((width - contentWidth) / 2, 0);
        expect(box!.width).toBeCloseTo(contentWidth, 0);
      }).toPass({ timeout: 5_000 });
      const padding = row === headerRow && width <= 409 ? "12px" : width < 1024 ? "16px" : "24px";
      await expect(row).toHaveCSS("padding-left", padding);
      await expect(row).toHaveCSS("padding-right", padding);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("shop cards and the product gallery stay compact across screen sizes", async ({ page }) => {
  await page.route("https://res.cloudinary.com/**", (route) => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="120"><rect width="80" height="120" fill="#F3E5E2"/></svg>',
  }));
  await page.goto("/shop");
  const grid = page.locator("#catalogue .shop-product-grid:visible");
  const card = grid.locator("article").first();
  const empty = page.getByRole("heading", { name: "No products found" });
  await expect(card.or(empty)).toBeVisible();
  test.skip(await empty.isVisible(), "Requires a published product");
  const shopFilters = page.getByRole("button", { name: "Filters", exact: true });
  const sidebar = page.getByRole("complementary", { name: "Filters" });
  const widths = [320, 375, 768, 1024, 1280, 1440, 1920, 2560];

  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const tracks = await grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").map(Number.parseFloat));
    expect(tracks).toHaveLength(width < 640 ? 2 : width < 1280 ? 3 : 4);
    const cardBox = (await card.boundingBox())!;
    expect(cardBox.width).toBeCloseTo(tracks[0], 0);
    const imageBox = (await card.getByRole("link").locator(":scope > div").first().boundingBox())!;
    expect(imageBox.height).toBeCloseTo(imageBox.width, 0);
    const cartButton = (await card.getByRole("button").boundingBox())!;
    expect(cartButton.width).toBeGreaterThanOrEqual(44);
    expect(cartButton.height).toBeGreaterThanOrEqual(44);
    if (width >= 1024) {
      expect(cardBox.width).toBeGreaterThanOrEqual(220);
      expect(cardBox.width).toBeLessThanOrEqual(250);
      await expect(sidebar).toBeVisible();
      await expect(shopFilters).toBeHidden();
    } else {
      await expect(sidebar).toBeHidden();
      await expect(shopFilters).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }

  const productHref = (await card.getByRole("link").getAttribute("href"))!;
  await page.goto(productHref);
  const title = page.getByRole("main").getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  const layout = page.getByRole("main").locator(".product-detail-layout");
  const gallery = layout.locator(":scope > div").first();
  const frame = gallery.locator(".aspect-square").first();
  const share = layout.getByRole("button", { name: "Share product" });
  const quantity = layout.getByRole("group", { name: "Quantity" });
  const add = layout.getByRole("button", { name: /add to cart|sold out/i });

  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const frameBox = (await frame.boundingBox())!;
    const titleBox = (await title.boundingBox())!;
    const shareBox = (await share.boundingBox())!;
    expect(shareBox.x).toBeGreaterThanOrEqual(titleBox.x + titleBox.width);
    expect(shareBox.y + shareBox.height).toBeGreaterThan(titleBox.y);
    const photo = frame.locator("img");
    if (await photo.count()) {
      await expect(photo).toHaveCSS("object-fit", "contain");
      await expect(photo).toHaveCSS("padding", "0px");
    }

    if (width >= 1024) {
      expect(frameBox.width).toBeLessThanOrEqual(520);
      expect(frameBox.height).toBeCloseTo(frameBox.width, 0);
      expect(titleBox.x - frameBox.x - frameBox.width).toBeCloseTo(width < 1280 ? 40 : 48, 0);
      await expect(title).toHaveCSS("font-size", width < 1280 ? "28px" : "32px");
      await expect(quantity).toHaveCSS("height", "48px");
      await expect(add).toHaveCSS("height", "48px");
      expect((await quantity.boundingBox())!.y).toBeCloseTo((await add.boundingBox())!.y, 0);
    } else {
      expect(frameBox.width).toBeCloseTo((await layout.boundingBox())!.width, 0);
      expect(frameBox.height).toBeCloseTo(frameBox.width, 0);
      expect(titleBox.y).toBeGreaterThan(frameBox.y + frameBox.height);
      expect(shareBox.y).toBeGreaterThan(frameBox.y + frameBox.height);
      const titleSize = await title.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
      expect(titleSize).toBeCloseTo(Math.min(28, Math.max(22, 18 + width * 0.014)), 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }

  await page.setViewportSize({ width: 375, height: 900 });
  const swipeable = gallery.getByRole("region", { name: "Product images" });
  if (await swipeable.count()) {
    await expect(gallery.getByRole("status")).toHaveText(/Photo 1 of/);
    await swipeable.focus();
    await page.keyboard.press("ArrowRight");
    await expect(gallery.getByRole("status")).toHaveText(/Photo 2 of/);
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
  await expect(page.getByRole("main").locator("#catalogue:visible")).toBeVisible({ timeout: 20_000 });
  const nav = page.getByRole("navigation", { name: "Customer mobile navigation" });
  const header = page.getByRole("banner");
  for (const locale of ["en", "te"]) {
    if (locale === "te") await header.getByRole("button", { name: "Switch language to Telugu" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 812 });
      await expect(page.getByRole("searchbox")).toHaveCount(0);
      const searchTrigger = header.getByRole("button", { name: locale === "en" ? "Search products" : "ఉత్పత్తులు వెతకండి" });
      expect((await searchTrigger.boundingBox())?.height).toBeGreaterThanOrEqual(44);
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

test("cart purchase panel updates totals and leaves the price breakdown above the bottom bar", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => {
    localStorage.setItem("slc-cart-v1", JSON.stringify({
      items: [{ variantId: "test-variant", productId: "test-product", quantity: 1 }],
      couponCode: null,
    }));
  });
  await page.route("**/api/v1/cart/validate", async (route) => {
    const { items: [{ quantity }], couponCode } = route.request().postDataJSON();
    const couponDiscount = couponCode === "CART20" ? 20 : 0;
    await route.fulfill({ json: { success: true, data: {
      issues: [], totalSavings: 100 * quantity + couponDiscount,
      pricing: { subtotalAfterAutomaticDiscount: 99 * quantity, finalSubtotal: 99 * quantity - couponDiscount,
        couponDiscountTotal: couponDiscount, couponCode: couponDiscount ? couponCode : null },
      lineDetails: [{
        variantId: "test-variant", productId: "test-product", productName: "Artificial Flower Bouquet", productSlug: "artificial-flower-bouquet",
        variantName: "Default", quantity, availableStock: 2, thumbnailUrl: null, originalUnitPrice: 199,
        effectiveUnitPrice: 99, sellingUnitPrice: 99, discountPercent: 50, savingsAmount: 100 * quantity, lineTotal: 99 * quantity,
      }],
    } } });
  });
  await page.goto("/cart");
  await expect(page.getByRole("link", { name: "Artificial Flower Bouquet" })).toHaveAttribute("href", "/products/artificial-flower-bouquet");
  await expect(page.getByText("Default", { exact: true })).toHaveCount(0);
  const purchaseBar = page.locator("main .mobile-purchase-action");
  await expect(purchaseBar).toContainText("You'll save ₹100 on this order");
  const increment = page.getByRole("button", { name: "Increase quantity of Artificial Flower Bouquet" });
  await expect(increment).toBeVisible();
  expect((await increment.boundingBox())?.width).toBeGreaterThanOrEqual(44);
  await increment.click();
  const action = purchaseBar.locator("button");
  const priceDetails = page.getByRole("region", { name: "Price details" });
  await expect(action).toBeVisible();
  await expect(priceDetails).toContainText("₹198");
  await expect(purchaseBar).toContainText("You'll save ₹200 on this order");
  await expect(purchaseBar.locator("s")).toHaveText("₹398");
  await expect(purchaseBar.locator("strong")).toHaveText("₹198");
  await page.getByRole("textbox", { name: "Coupon code" }).fill("CART20");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(purchaseBar).toContainText("You'll save ₹220 on this order");
  await expect(purchaseBar.locator("strong")).toHaveText("₹178");
  await expect(priceDetails).toContainText("CART20");
  await expect(purchaseBar.getByRole("link", { name: "View price details" })).toHaveCount(0);
  await expect(page.locator('main a[href="/shop"]')).toHaveCount(0);
  await expect(increment).toBeDisabled();
  await expect(purchaseBar).toHaveCSS("position", "fixed");
  await expect(page.getByRole("navigation", { name: "Customer mobile navigation" }).getByRole("link", { name: /Cart/ })).toHaveAttribute("aria-current", "page");
  for (const locale of ["en", "te"]) {
    if (locale === "te") await page.getByRole("button", { name: "Switch language to Telugu" }).click();
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 700 });
      await page.evaluate(() => window.scrollTo(0, 0));
      const barAtTop = (await purchaseBar.boundingBox())!;
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const nav = await page.getByRole("navigation", { name: "Customer mobile navigation" }).boundingBox();
      const bar = (await purchaseBar.boundingBox())!;
      const details = (await page.locator("section[aria-labelledby='cart-price-details']").boundingBox())!;
      expect(bar.y).toBeCloseTo(barAtTop.y, 0);
      expect(bar.y + bar.height).toBeCloseTo(nav!.y, 0);
      expect(details.y + details.height).toBeLessThan(bar.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(purchaseBar).toHaveCSS("position", "static");
  await expect(action).toBeVisible();
});

test("cart updates amounts before validation and waits for a fresh check before checkout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.addInitScript(() => localStorage.setItem("slc-cart-v1", JSON.stringify({
    items: [{ variantId: "optimistic-cart", productId: "fixture-product", quantity: 1 }], couponCode: null,
  })));
  const quantityCheck = Promise.withResolvers<void>();
  const checkoutCheck = Promise.withResolvers<void>();
  let checks = 0;
  await page.route("**/api/v1/cart/validate", async (route) => {
    const { items: [{ quantity }] } = route.request().postDataJSON();
    checks += 1;
    if (checks === 2) await quantityCheck.promise;
    if (checks === 3) await checkoutCheck.promise;
    await route.fulfill({ json: { success: true, data: {
      issues: [], totalSavings: 100 * quantity, grandTotal: 99 * quantity, delivery: { eligible: true, deliveryCharge: 0 },
      pricing: { finalSubtotal: 99 * quantity, couponDiscountTotal: 0 },
      lineDetails: [{ variantId: "optimistic-cart", productId: "fixture-product", productName: "Gift box", variantName: "Default",
        quantity, availableStock: 5, originalUnitPrice: 199, sellingUnitPrice: 99, effectiveUnitPrice: 99,
        lineSubtotal: 99 * quantity, lineTotal: 99 * quantity, savingsAmount: 100 * quantity }],
    } } });
  });

  try {
    await page.goto("/cart");
    const summary = page.getByRole("group", { name: "Cart purchase summary" });
    await expect(summary).toContainText("You'll save ₹100 on this order");
    await page.getByRole("button", { name: "Increase quantity of Gift box" }).click();
    await expect(summary).toContainText("You'll save ₹200 on this order");
    await expect(summary.locator("strong")).toHaveText("₹198");
    await expect(page.getByText("Item total", { exact: true }).locator("..")).toContainText("₹198");
    await expect(page.getByText(/Updating totals/)).toHaveCount(0);
    await expect.poll(() => checks).toBe(2);
    const settled = page.waitForResponse("**/api/v1/cart/validate");
    quantityCheck.resolve();
    await settled;
    const action = summary.getByRole("button", { name: "Proceed to Checkout" });
    await action.click();
    await expect(action).toBeDisabled();
    await expect(action).toHaveAttribute("aria-busy", "true");
    await expect(page).toHaveURL(/\/cart$/);
    await expect.poll(() => checks).toBe(3);
    checkoutCheck.resolve();
    await expect(page).toHaveURL(/\/checkout$/);
  } finally {
    quantityCheck.resolve();
    checkoutCheck.resolve();
  }
});

test("checkout pins the WhatsApp action above mobile navigation and keeps it inline on desktop", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("slc-cart-v1", JSON.stringify({
      items: [{ variantId: "test-variant", quantity: 1 }],
      couponCode: null,
    }));
  });
  await page.route("**/api/v1/cart/validate", (route) => route.fulfill({
    json: { success: true, data: {
      issues: [], totalSavings: 0,
      pricing: { finalSubtotal: 99 }, delivery: { deliveryCharge: 0 }, grandTotal: 99,
      lineDetails: [{ variantId: "test-variant", productName: "Test bouquet", variantName: "Default",
        quantity: 1, effectiveUnitPrice: 99, lineSubtotal: 99, lineTotal: 99 }],
    } },
  }));
  await page.goto("/checkout");

  const actions = page.getByRole("group", { name: "Checkout actions" });
  const send = actions.getByRole("button", { name: "Order on WhatsApp" });
  const summary = page.getByRole("region", { name: "Order summary" });
  const contact = page.getByRole("region", { name: "Contact details" });
  const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
  const mobileNav = page.getByRole("navigation", { name: "Customer mobile navigation" });
  await expect(breadcrumb.getByRole("link", { name: "Cart" })).toHaveAttribute("href", "/cart");
  await expect(actions.getByRole("link")).toHaveCount(0);
  await expect(send).toBeEnabled();
  await expect(summary.getByText("₹99", { exact: true }).last()).toBeVisible();
  await expect(summary.getByRole("link", { name: "Edit cart" })).toHaveAttribute("href", "/cart");
  await expect(summary.getByText("Test bouquet")).toBeVisible();
  await expect(summary.getByRole("textbox", { name: "Coupon code" })).toHaveCount(0);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 620 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const actionAtTop = (await actions.boundingBox())!;
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await actions.scrollIntoViewIfNeeded();
    const sendBox = (await send.boundingBox())!;
    const summaryBox = (await summary.boundingBox())!;
    expect(sendBox.height).toBeGreaterThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    if (width === 320) {
      await expect(actions).toHaveCSS("position", "fixed");
      const bar = (await actions.boundingBox())!;
      const notice = (await page.getByText(/The store will confirm your order through WhatsApp/).boundingBox())!;
      await expect(mobileNav.getByRole("link")).toHaveCount(4);
      await expect(mobileNav.locator('a[href="/cart"]')).toHaveAttribute("aria-current", "page");
      const nav = (await mobileNav.boundingBox())!;
      expect(bar.y).toBeCloseTo(actionAtTop.y, 0);
      expect(bar.y + bar.height).toBeCloseTo(nav.y, 0);
      expect(notice.y + notice.height).toBeLessThan(bar.y);
    } else {
      await expect(actions).toHaveCSS("position", "static");
      expect(summaryBox.y + summaryBox.height).toBeLessThan(sendBox.y);
      const contactBox = (await contact.boundingBox())!;
      expect(contactBox.x + contactBox.width).toBeLessThan(summaryBox.x);
    }
  }

  const phone = page.getByRole("textbox", { name: /Mobile number/ });
  await send.click();
  await expect(phone).toBeFocused();
  await expect(page.getByText("Enter a 10-digit mobile number.")).toBeVisible();
  await phone.fill("9876543210");
  await page.getByRole("textbox", { name: "Name (optional)" }).fill("Test shopper");
  await breadcrumb.getByRole("link", { name: "Cart" }).click();
  await expect(page).toHaveURL(/\/cart$/, { timeout: 35_000 });
  await page.goto("/checkout");
  await expect(phone).toHaveValue("9876543210");
  await expect(page.getByRole("textbox", { name: "Name (optional)" })).toHaveValue("Test shopper");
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

  const [galleryList, galleryRename, galleryDownload, folderPreview] = await Promise.all([
    request.get("/api/v1/admin/gallery"),
    request.post("/api/v1/admin/gallery", { data: { action: "rename", names: [] } }),
    request.get("/api/v1/admin/gallery/22222222-2222-4222-8222-222222222222/download"),
    request.get("/api/v1/admin/gallery/folder-preview?verify=1"),
  ]);
  expect([galleryList.status(), galleryRename.status(), galleryDownload.status(), folderPreview.status()]).toEqual([401, 401, 401, 401]);
});
