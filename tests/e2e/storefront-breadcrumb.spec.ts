import { expect, test } from "@playwright/test";

for (const width of [320, 1440]) {
  test(`storefront breadcrumb navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb", exact: true });
    const current = breadcrumb.locator('[aria-current="page"]');
    const heading = page.getByRole("heading", { level: 1 });

    for (const [path, label, parent] of [
      ["/cart", "Cart", null],
      ["/checkout", "Checkout", ["Cart", "/cart"]],
      ["/shop?view=categories", "Categories", ["Shop", "/shop"]],
      ["/shop", "Shop", null],
    ] as const) {
      await page.goto(path);
      await expect(current).toHaveText(label);
      await expect(current).not.toHaveAttribute("href");
      await expect(heading).toHaveCSS("position", "absolute");
      await expect(breadcrumb.getByRole("link")).toHaveCount(parent ? 1 : 0);
      if (parent) {
        const link = breadcrumb.getByRole("link", { name: parent[0], exact: true });
        await expect(link).toHaveAttribute("href", parent[1]);
        const box = (await link.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(24);
        expect(box.height).toBeGreaterThanOrEqual(44);
        const linkLabel = (await link.locator("span").boundingBox())!;
        const separator = (await breadcrumb.locator("svg").boundingBox())!;
        const currentLabel = (await current.boundingBox())!;
        expect(separator.x - (linkLabel.x + linkLabel.width)).toBeLessThanOrEqual(8);
        expect(currentLabel.x - (separator.x + separator.width)).toBeCloseTo(4, 0);
      }
      await expect(breadcrumb.locator("svg")).toHaveCount(parent ? 1 : 0);
      await expect(breadcrumb).toHaveCSS("font-size", width < 768 ? "12px" : "14px");
    }

    const productLink = page.getByRole("main").locator('a[href^="/products/"]').first();
    await expect(productLink).toBeAttached();
    await page.goto((await productLink.getAttribute("href"))!);
    await expect(heading).toBeVisible();
    await expect(heading).not.toHaveClass("sr-only");
    await expect(current).toHaveText(await heading.innerText());
    await expect(current).toHaveCSS("text-overflow", "ellipsis");
    await expect(breadcrumb.locator("svg")).toHaveCount(2);
    await expect(breadcrumb.getByRole("link", { name: "Shop", exact: true })).toHaveAttribute("href", "/shop");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    const category = breadcrumb.getByRole("link").last();
    const categoryName = await category.innerText();
    const categoryUrl = (await category.getAttribute("href"))!;
    expect(categoryUrl).toMatch(/^\/shop\?category=/);
    await category.click();
    await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === categoryUrl, { timeout: 35_000 });
    await expect(current).toHaveText(categoryName);
    await expect(heading).toHaveCSS("position", "absolute");
    await page.getByRole("button", { name: "Switch language to Telugu" }).click();
    await expect(breadcrumb.getByRole("link", { name: "షాప్" })).toHaveAttribute("href", "/shop");
  });
}
