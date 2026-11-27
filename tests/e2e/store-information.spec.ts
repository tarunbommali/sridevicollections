import { expect, test } from "@playwright/test";

const pages = [
  ["About Us", "/about", "browse-and-build-your-cart"],
  ["Privacy Policy", "/privacy", "information-you-provide"],
  ["Terms & Conditions", "/terms", "order-confirmation"],
  ["Delivery, Returns & Refunds", "/delivery-returns", "store-pickup"],
] as const;

for (const width of [360, 820, 1280]) {
  test(`store information links and draft policies work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    for (const [title, path, sectionId] of pages) {
      const footer = page.getByRole("navigation", { name: "Store information" });
      const link = footer.getByRole("link", { name: title, exact: true });
      await expect(link).toHaveAttribute("href", path);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${path}$`), { timeout: 20000 });
      const heading = page.getByRole("heading", { level: 1, name: title });
      await expect(heading).toBeVisible();
      if (path === "/about") {
        await expect(page.getByRole("link", { name: "Explore Collections" })).toHaveAttribute("href", "/shop");
      } else {
        await expect(heading.locator("..").getByText("Draft · Awaiting owner review", { exact: true })).toBeVisible();
        await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toHaveAttribute("content", /noindex/);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      const sidebar = page.getByRole("navigation", { name: "On this page" });
      const sectionHeading = page.locator(`#${sectionId}`);
      if (width >= 1024) {
        await expect(sidebar).toBeVisible();
        const headings = page.getByRole("article").getByRole("heading", { level: 2 });
        await expect(sidebar.getByRole("link")).toHaveText(await headings.allTextContents());
        const banner = page.getByRole("banner");
        const logo = await banner.getByRole("link", { name: /^Sridevi Collections,/ }).boundingBox();
        const switcher = await banner.getByRole("button", { name: "Switch language to Telugu" }).boundingBox();
        const headingBox = await heading.boundingBox();
        const sidebarBox = await sidebar.boundingBox();
        expect(Math.abs(headingBox!.x - logo!.x)).toBeLessThan(1);
        expect(Math.abs(sidebarBox!.x + sidebarBox!.width - switcher!.x - switcher!.width)).toBeLessThan(1);

        const sectionLink = sidebar.locator(`a[href="#${sectionId}"]`);
        await sectionLink.focus();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(new RegExp(`#${sectionId}$`));
        await expect(sectionHeading).toBeFocused();
      } else {
        await expect(sidebar).toHaveCount(0);
      }
      await page.goto(`${path}#${sectionId}`);
      await page.reload();
      await expect(sectionHeading).toBeInViewport();
      await expect.poll(() => sectionHeading.evaluate((element) => {
        const banner = document.querySelector("header");
        return element.getBoundingClientRect().top - (banner?.getBoundingClientRect().bottom ?? 0);
      })).toBeGreaterThanOrEqual(0);
    }

    await page.getByRole("button", { name: "Switch language to Telugu" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "డెలివరీ, రిటర్నులు, రీఫండ్లు" })).toBeVisible();
    if (width >= 1024) {
      const sidebar = page.getByRole("navigation", { name: "ఈ పేజీలో" });
      await expect(sidebar.getByRole("link")).toHaveText(
        await page.getByRole("article").getByRole("heading", { level: 2 }).allTextContents(),
      );
      await expect(sidebar.getByRole("link", { name: "దుకాణంలో పికప్" })).toHaveAttribute("href", "#store-pickup");
    }
    const footer = page.getByRole("navigation", { name: "దుకాణ సమాచారం" });
    await footer.getByRole("link", { name: "గోప్యతా విధానం" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "గోప్యతా విధానం" })).toBeVisible();
  });
}
