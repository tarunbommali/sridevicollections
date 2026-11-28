import { expect, test } from "@playwright/test";

test("mobile filter sheet drafts, applies and dismisses on the Shop page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const shop = "/shop?search=gift&limit=12&page=2";
  await page.goto(shop);
  const trigger = page.getByRole("button", { name: /^Filters/ });
  const sheet = page.getByRole("dialog", { name: "Filters" });
  const apply = sheet.getByRole("button", { name: "Apply filters" });
  const groups = sheet.getByRole("group", { name: "Filter groups" });
  const section = (name: string) => groups.getByRole("button", { name, exact: true });

  for (const width of [320, 360, 375, 390, 430, 640, 768, 1023]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(trigger).toHaveCount(1);
    await expect(page.getByRole("complementary", { name: "Filters" })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await trigger.click();
  await expect(sheet).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  expect(await sheet.evaluate((node) => node.matches(":modal"))).toBe(true);
  await expect(section("Sort")).toHaveAttribute("aria-pressed", "true");
  await expect(sheet.getByRole("radio", { name: "Featured", exact: true })).toBeChecked();
  await sheet.getByRole("radio", { name: "Highest discount" }).check();
  await section("Price").click();
  await expect(section("Sort")).toHaveAccessibleDescription("Has a selected filter");
  await expect(sheet.getByRole("radio", { name: "Highest discount" })).toHaveCount(0);
  await expect(sheet.getByText("Selected price range")).toBeVisible();
  const underHundred = sheet.getByRole("radio", { name: "Under ₹100" });
  await underHundred.check();
  await expect(underHundred.locator("..")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(sheet.getByText("Under ₹100", { exact: true })).toHaveCount(2);
  await section("Availability").click();
  await sheet.getByRole("checkbox", { name: "In stock only" }).check();
  await expect(apply).toHaveAccessibleDescription("Selected filter groups: 3");
  await section("Price").click();
  await expect(sheet.getByRole("radio", { name: "Under ₹100" })).toBeChecked();
  await section("Category").click();
  await expect(sheet.getByRole("radio", { name: "All categories" })).toBeChecked();
  const categoryOptions = sheet.getByRole("group", { name: "Category", exact: true }).getByRole("radio");
  if (await categoryOptions.count() > 12) {
    await categoryOptions.last().scrollIntoViewIfNeeded();
    await expect(categoryOptions.last()).toBeInViewport();
    await expect(section("Sort")).toBeInViewport();
    await expect(sheet.getByRole("heading", { name: "Filters" })).toBeInViewport();
    await expect(apply).toBeInViewport();
  }
  await section("Discount").click();
  await expect(sheet.getByRole("checkbox", { name: "Discounted products only" })).not.toBeChecked();
  for (const width of [320, 360, 375, 390, 430, 768]) {
    await page.setViewportSize({ width, height: 700 });
    const rail = (await groups.boundingBox())!;
    const options = (await sheet.getByRole("group", { name: "Discount", exact: true }).boundingBox())!;
    expect(rail.width / width).toBeCloseTo(0.34, 2);
    expect(options.x).toBeGreaterThanOrEqual(rail.x + rail.width);
    expect(options.x + options.width).toBeLessThanOrEqual(width);
    await expect(apply).toBeInViewport();
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(page).toHaveURL(/\/shop\?search=gift&limit=12&page=2$/);
  await expect(sheet.getByRole("heading", { name: "Filters" })).toBeInViewport();
  await expect(apply).toBeInViewport();
  await apply.click();
  await expect(sheet).toBeHidden();
  await expect(trigger).toHaveText("Filters (3)");
  await expect(page).toHaveURL((url) => url.pathname === "/shop" && !url.searchParams.has("page") &&
    url.searchParams.get("sort") === "discount" && url.searchParams.get("maxPrice") === "99" &&
    url.searchParams.get("inStock") === "true" && url.searchParams.get("search") === "gift");
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
  await expect(page.getByRole("navigation", { name: "Customer mobile navigation" })).toBeVisible();

  const dismissals = {
    Close: () => sheet.getByRole("button", { name: "Close filters" }).click(),
    Escape: () => page.keyboard.press("Escape"),
    Back: () => page.goBack(),
    Backdrop: () => page.mouse.click(8, 4),
    Swipe: async () => {
      const handle = await sheet.locator("header > div").first().boundingBox();
      const x = handle!.x + handle!.width / 2;
      const y = handle!.y + handle!.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + 85);
      await page.mouse.up();
    },
  };
  for (const [name, dismiss] of Object.entries(dismissals)) {
    await test.step(`${name} discards draft`, async () => {
      await trigger.click();
      await expect(section("Sort")).toHaveAttribute("aria-pressed", "true");
      await sheet.getByRole("button", { name: "Clear all" }).click();
      await expect(sheet.getByRole("radio", { name: "Featured", exact: true })).toBeChecked();
      await dismiss();
      await expect(sheet, `${name} should close the sheet`).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(trigger).toHaveText("Filters (3)");
      await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
    });
  }

  await trigger.click();
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("complementary", { name: "Filters" }).getByRole("radio", { name: "Highest discount" })).toBeChecked();
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
  await page.setViewportSize({ width: 390, height: 800 });
  await trigger.click();
  await sheet.getByRole("button", { name: "Clear all" }).click();
  await section("Price").click();
  await expect(sheet.getByRole("radio", { name: "Any price" })).toBeChecked();
  await section("Availability").click();
  await expect(sheet.getByRole("checkbox", { name: "In stock only" })).not.toBeChecked();
  await apply.click();
  await expect(page).toHaveURL(/\/shop\?search=gift&limit=12$/);
  await expect(trigger).toHaveText("Filters");
});

test("desktop sidebar applies immediately and preserves search and collection view", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto("/shop?search=gift&view=categories&page=2&sort=invalid");
  const sidebar = page.getByRole("complementary", { name: "Filters" });
  const clear = sidebar.getByRole("button", { name: "Clear all" });
  for (const width of [1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(sidebar).toBeVisible();
    await expect(sidebar).toHaveCSS("position", "sticky");
    await expect(page.getByRole("button", { name: "Filters", exact: true })).toHaveCount(0);
    const layout = await sidebar.boundingBox();
    const results = await page.locator("#catalogue").boundingBox();
    const header = await page.getByRole("banner").locator(":scope > div").first().boundingBox();
    const expectedInset = Math.max(0, (width - 1280) / 2) + 24;
    expect(layout!.x).toBeCloseTo(expectedInset, 0);
    expect(layout!.x).toBeGreaterThan(header!.x);
    expect(layout!.width).toBe(250);
    expect(results!.x - (layout!.x + layout!.width)).toBe(24);
    expect(results!.y).toBeCloseTo(layout!.y, 0);
    await expect(page.getByRole("heading", { name: "Categories", exact: true })).toHaveCSS("position", "absolute");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await expect(clear).toBeDisabled();
  const showMore = sidebar.getByRole("button", { name: "Show more" });
  if (await showMore.count()) {
    const categoryControls = sidebar.getByRole("group", { name: "Category" }).getByRole("radio");
    const collapsedCount = await categoryControls.count();
    await showMore.click();
    expect(await categoryControls.count()).toBeGreaterThan(collapsedCount);
    await sidebar.getByRole("button", { name: "Show less" }).click();
    await expect(categoryControls).toHaveCount(collapsedCount);
  }
  await sidebar.getByRole("radio", { name: "Highest discount" }).check();
  await expect(page).toHaveURL((url) => url.searchParams.get("sort") === "discount" && !url.searchParams.has("page"));
  await sidebar.getByRole("radio", { name: "Under ₹100" }).check();
  const category = sidebar.getByRole("group", { name: "Category" }).getByRole("radio").nth(1);
  await category.check();
  const categorySlug = await category.inputValue();
  await expect(page).toHaveURL((url) => url.searchParams.get("sort") === "discount" &&
    url.searchParams.get("maxPrice") === "99" && url.searchParams.get("category") === categorySlug &&
    url.searchParams.get("view") === "categories" && url.searchParams.get("search") === "gift");
  await sidebar.getByRole("checkbox", { name: "In stock only" }).check();
  await sidebar.getByRole("checkbox", { name: "Discounted products only" }).check();
  await expect(page).toHaveURL((url) => url.searchParams.get("inStock") === "true" && url.searchParams.get("onSale") === "true");
  await page.reload();
  await expect(sidebar.getByRole("radio", { name: "Highest discount" })).toBeChecked();
  await clear.click();
  await expect(page).toHaveURL(/\/shop\?search=gift&view=categories$/);
  await expect(clear).toBeDisabled();
});

test("desktop filters scroll without a visible scrollbar or moving the header", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 600 });
  await page.goto("/shop");
  const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
  const sidebar = page.getByRole("complementary", { name: "Filters" });
  const options = sidebar.getByRole("region", { name: "Filter groups" });
  const heading = sidebar.getByRole("heading", { name: "Filters" });
  const lastOption = options.getByRole("checkbox", { name: "Discounted products only" });
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText("Shop");
  await expect(page.getByRole("heading", { level: 1, name: "Shop" })).toHaveCSS("position", "absolute");
  const breadcrumbBox = (await breadcrumb.boundingBox())!;
  expect((await sidebar.boundingBox())!.y).toBeCloseTo(breadcrumbBox.y + breadcrumbBox.height, 0);
  await expect(options).toHaveAttribute("tabindex", "0");
  await expect(options).toHaveCSS("overflow-y", "auto");
  await expect(options).toHaveCSS("scrollbar-width", "none");
  await expect(lastOption).not.toBeInViewport();

  await options.hover();
  const wheelHeaderPosition = await heading.boundingBox();
  const wheelBodyScroll = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 90);
  await expect.poll(() => options.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(await heading.boundingBox()).toEqual(wheelHeaderPosition);
  expect(await page.evaluate(() => window.scrollY)).toBe(wheelBodyScroll);

  await options.focus();
  await expect(options).toBeFocused();
  const keyboardHeaderPosition = await heading.boundingBox();
  const keyboardBodyScroll = await page.evaluate(() => window.scrollY);
  const optionsScroll = await options.evaluate((element) => element.scrollTop);
  await options.press("End");
  await expect.poll(() => options.evaluate((element) => element.scrollTop)).toBeGreaterThan(optionsScroll);
  await expect(lastOption).toBeInViewport();
  expect(await heading.boundingBox()).toEqual(keyboardHeaderPosition);
  expect(await page.evaluate(() => window.scrollY)).toBe(keyboardBodyScroll);
  await expect(sidebar.getByRole("button", { name: "Clear all" })).toBeInViewport();
});
