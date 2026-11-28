import { expect, test } from "@playwright/test";

for (const source of ["card", "details"] as const) {
  test(`product cart actions stay in sync after adding from ${source}`, async ({ page }) => {
    await page.route("https://res.cloudinary.com/**", (route) => route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" />',
    }));
    await page.goto("/shop?inStock=true");
    const catalogue = page.locator("#catalogue:visible");
    await expect(catalogue.getByText(/^\d[\d,]* products?$/)).toBeVisible();
    await expect(catalogue.locator("article").first().or(catalogue.getByRole("heading", { name: "No products found" }))).toBeVisible();
    const availableCard = catalogue.locator("article").filter({
      has: page.getByRole("button", { name: /^Add .* to cart$/ }),
      hasNot: page.getByRole("combobox"),
    }).first();
    test.skip(!await availableCard.count(), "Requires a published, in-stock product with one variant");
    const productPath = (await availableCard.getByRole("link").getAttribute("href"))!;
    const productName = await availableCard.getByRole("heading").innerText();
    const card = catalogue.locator("article").filter({ has: page.locator(`a[href=${JSON.stringify(productPath)}]`) });
    const cardAction = card.getByRole("button");
    const detailAction = page.getByRole("button", { name: "Add to Cart", exact: true });
    const cartLink = page.getByRole("link", { name: "Go to Cart", exact: true });
    await expect(cardAction).toBeEnabled({ timeout: 15_000 });
    if (source === "card") {
      const originalSize = (await cardAction.boundingBox())!;
      await cardAction.click();
      await expect(cardAction).toHaveAccessibleName(/^In cart/);
      await expect(cardAction.locator(".lucide-check")).toBeVisible();
      const checkedSize = (await cardAction.boundingBox())!;
      expect([checkedSize.width, checkedSize.height]).toEqual([originalSize.width, originalSize.height]);
      await card.getByRole("link").click();
    } else {
      await card.getByRole("link").click();
      await expect(page).toHaveURL((url) => url.pathname === productPath);
      await expect(detailAction).toBeEnabled();
      await detailAction.focus();
      await detailAction.press("Enter");
      await expect(cartLink).toBeFocused();
    }
    await expect(page).toHaveURL((url) => url.pathname === productPath);
    await expect(cartLink).toHaveAttribute("href", "/cart");
    await expect(detailAction).toHaveCount(0);
    const quantity = page.getByRole("spinbutton", { name: "Quantity" });
    const mobileNav = page.getByRole("navigation", { name: "Customer mobile navigation" });
    const decrease = page.getByRole("button", { name: "Decrease quantity" });
    const increase = page.getByRole("button", { name: "Increase quantity" });
    await expect(quantity).toHaveValue("1");
    await expect(decrease).toBeEnabled();
    const stockLimit = Number(await quantity.getAttribute("max"));
    const expectedQuantity = stockLimit > 1 ? "2" : "1";
    if (stockLimit > 1) {
      await increase.click();
      await expect(quantity).toHaveValue("2");
      await decrease.click();
      await expect(quantity).toHaveValue("1");
      await increase.click();
    } else {
      await expect(increase).toBeDisabled();
    }
    await page.reload();
    await expect(cartLink).toBeVisible();
    await expect(quantity).toHaveValue(expectedQuantity);
    if (await mobileNav.isVisible()) await expect(mobileNav.locator('a[href="/cart"]')).toHaveAccessibleName(/\(1 item\)/);
    await cartLink.click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByRole("link", { name: productName, exact: true })).toHaveAttribute("href", productPath);
    await expect(page.getByRole("button", { name: `Decrease quantity of ${productName}` }).locator("+ span")).toHaveText(expectedQuantity);
    await page.getByRole("button", { name: `Remove ${productName}` }).click();
    await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
    await page.goto(productPath);
    await expect(detailAction).toBeEnabled();
    await expect(cartLink).toHaveCount(0);
    await detailAction.click();
    await expect(cartLink).toBeVisible();
    await decrease.click();
    await expect(quantity).toHaveValue("1");
    await expect(detailAction).toBeEnabled();
    await expect(cartLink).toHaveCount(0);
    if (await mobileNav.isVisible()) await expect(mobileNav.getByRole("link", { name: "Cart", exact: true })).toBeVisible();
    await page.goto("/shop?inStock=true");
    await expect(card.getByRole("button", { name: `Add ${productName} to cart` })).toBeEnabled({ timeout: 15_000 });
    await expect(card.locator(".lucide-check")).toHaveCount(0);
  });
}
