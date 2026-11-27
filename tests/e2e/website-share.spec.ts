import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/website-share", (route) =>
    route.fulfill({ json: { success: true, data: { offer: null } } }),
  );
});

test("keeps search, sharing and language in order without narrowing the wordmark", async ({ page }, testInfo) => {
  if (testInfo.project.name === "mobile-chrome") await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  const header = page.locator("header").first();
  const search = header.getByRole("button", { name: /^Search( products)?$/i });
  const share = header.getByRole("button", { name: "Share Sridevi Collections" });
  const language = header.getByRole("button", { name: "Switch language to Telugu" });
  const logo = header.locator('img[src="/sridevi-wordmark.svg"]');
  const [searchBox, shareBox, languageBox, logoBox] = await Promise.all(
    [search, share, language, logo].map((target) => target.boundingBox()),
  );
  expect(logoBox!.width).toBe(155);
  expect(logoBox!.x + logoBox!.width).toBeLessThanOrEqual(searchBox!.x);
  expect(searchBox!.x + searchBox!.width).toBeLessThanOrEqual(shareBox!.x);
  expect(shareBox!.width).toBeGreaterThanOrEqual(44);
  expect(shareBox!.height).toBeGreaterThanOrEqual(44);
  expect(shareBox!.x + shareBox!.width).toBeLessThanOrEqual(languageBox!.x);
  expect(languageBox!.x + languageBox!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("uses native sharing with one canonical URL and handles cancellation silently", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      value: async (data: ShareData) => {
        sessionStorage.setItem("share-data", JSON.stringify(data));
        throw new DOMException("The share was cancelled", "AbortError");
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Share Sridevi Collections" }).click();
  const dialog = page.getByRole("dialog", { name: "Share Sridevi Collections" });
  await dialog.getByRole("button", { name: "Share website" }).click();
  await expect(dialog).toBeHidden();
  const data = await page.evaluate(() => JSON.parse(sessionStorage.getItem("share-data")!));
  expect(data.url).toBe("https://sridevicollection.vercel.app/");
  expect(data.text).toContain("Check out Sridevi Collections");
  expect(data.text).not.toContain(data.url);
});

test("provides WhatsApp, clipboard and manual copy in the selected language", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(text: string) {
          if (sessionStorage.getItem("copied-share")) throw new Error("Clipboard unavailable");
          sessionStorage.setItem("copied-share", text);
        },
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Switch language to Telugu" }).click();
  await page.getByRole("button", { name: "శ్రీదేవి కలెక్షన్స్‌ను షేర్ చేయండి" }).click();
  const dialog = page.getByRole("dialog", { name: "శ్రీదేవి కలెక్షన్స్‌ను షేర్ చేయండి" });
  const whatsapp = dialog.getByRole("link", { name: "వాట్సాప్‌లో షేర్ చేయండి" });
  const href = new URL((await whatsapp.getAttribute("href"))!);
  expect(href.origin).toBe("https://wa.me");
  const message = href.searchParams.get("text");
  expect(message).toContain("నగలు, బహుమతులు");
  expect(message?.match(/https:\/\//g)).toHaveLength(1);
  const copy = dialog.getByRole("button", { name: "సందేశం, లింక్ కాపీ చేయండి" });
  await copy.click();
  await expect(dialog.getByText("లింక్ కాపీ అయింది")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("copied-share"))).toBe(message);
  await copy.click();
  await expect(dialog.getByRole("textbox")).toHaveValue(message!);
  await expect(dialog.getByText("లింక్ కాపీ అయింది")).toBeHidden();
});
