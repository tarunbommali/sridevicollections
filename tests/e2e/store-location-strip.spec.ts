import { expect, test } from "@playwright/test";

test("homepage displays compact non-sticky location strip below navbar and opens store details", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");

  const stripSection = page.getByRole("region", { name: "View store location and pickup details" });
  const trigger = stripSection.getByRole("button");
  await expect(trigger).toBeVisible();
  await expect(trigger).toContainText("Govindapuram, Srikakulam");

  await expect(stripSection).toHaveCSS("background-color", "rgb(243, 229, 226)");
  await expect(stripSection).toHaveCSS("border-radius", "0px");
  await expect(stripSection).toHaveCSS("box-shadow", "none");
  await expect(stripSection).toHaveCSS("position", "static");

  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const navbarBox = (await page.getByRole("banner").boundingBox())!;
    const stripBox = (await stripSection.boundingBox())!;
    expect(stripBox.y).toBeCloseTo(navbarBox.y + navbarBox.height, 0);
    expect(stripBox.height).toBeGreaterThanOrEqual(44);
    expect(stripBox.height).toBeLessThanOrEqual(52);
  }

  // Mobile bottom sheet
  await page.setViewportSize({ width: 360, height: 800 });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Govindapuram, Srikakulam, Andhra Pradesh 532218");
  await expect(dialog.getByRole("link", { name: "Get directions" })).toHaveAttribute(
    "href",
    /google\.com\/maps/,
  );
  const mobileDialogBox = (await dialog.boundingBox())!;
  expect(mobileDialogBox.width).toBe(360);
  await dialog.getByRole("button", { name: "Close store location" }).click();
  await expect(dialog).toBeHidden();

  // Desktop compact dialog
  await page.setViewportSize({ width: 1440, height: 900 });
  await trigger.click();
  await expect(dialog).toBeVisible();
  const desktopDialogBox = (await dialog.boundingBox())!;
  expect(desktopDialogBox.width).toBeLessThanOrEqual(450);
  await dialog.getByRole("button", { name: "Close store location" }).click();
  await expect(dialog).toBeHidden();
});

test("location strip does not appear on shop, cart, or checkout pages", async ({ page }) => {
  for (const route of ["/shop", "/cart", "/checkout"]) {
    await page.goto(route);
    await expect(
      page.getByRole("region", { name: "View store location and pickup details" }),
    ).toHaveCount(0);
  }
});
