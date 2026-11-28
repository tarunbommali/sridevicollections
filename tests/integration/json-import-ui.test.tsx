import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductImport } from "@/features/products/components/product-import";

describe("JSON Product Import tab", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("copies AI prompt, loads example JSON, previews duplicates, and confirms import", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            operationId: "11111111-1111-4111-8111-111111111111",
            items: [
              {
                index: 1,
                name: "Pearl Hair Clip",
                description: "A stylish pearl hair clip suitable for daily use and special occasions.",
                category: "Hair Accessories",
                categoryId: "44444444-4444-4444-8444-444444444444",
                originalPrice: 80,
                sellingPrice: 50,
                importStatus: "new",
                errors: [],
                matches: [],
                duplicateInBatch: false,
                resolution: "create_new",
              },
              {
                index: 2,
                name: "Women's Maroon Handbag",
                description: "A maroon handbag suitable for shopping and everyday use.",
                category: "Bags & Purses",
                categoryId: "55555555-5555-4555-8555-555555555555",
                originalPrice: 599,
                sellingPrice: 399,
                importStatus: "possible_duplicate",
                errors: [],
                matches: [
                  {
                    productId: "22222222-2222-4222-8222-222222222222",
                    sku: "SLC-050",
                    name: "Women's Maroon Handbag",
                    status: "published",
                    categoryName: "Bags & Purses",
                    variants: [{ id: "33333333-3333-4333-8333-333333333333", sku: "SLC-050-V001", name: "Default", originalPrice: 599, sellingPrice: 399 }],
                  },
                ],
                duplicateInBatch: false,
                resolution: "skip",
                targetProductId: "22222222-2222-4222-8222-222222222222",
                targetVariantId: "33333333-3333-4333-8333-333333333333",
              },
            ],
            counts: { total: 2, new: 1, possibleDuplicate: 1, invalid: 0 },
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            operationId: "11111111-1111-4111-8111-111111111111",
            created: 1,
            updated: 0,
            skipped: 1,
            failed: 0,
            results: [],
          },
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const onCommitted = vi.fn().mockResolvedValue(undefined);
    const onViewProducts = vi.fn();

    render(
      <ProductImport
        embedded
        categoryNames={["Hair Accessories", "Bags & Purses", "Personal Care"]}
        onCommitted={onCommitted}
        onError={vi.fn()}
        onViewProducts={onViewProducts}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "JSON" }));

    fireEvent.click(screen.getByRole("button", { name: "Copy AI prompt" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    const prompt = writeText.mock.calls[0][0];
    expect(prompt).toContain("Sridevi Collections — Product JSON Generator");
    expect(prompt).toContain('["Hair Accessories","Bags & Purses","Personal Care"]');
    expect(prompt).toContain("suggest one concise new category name");
    expect(prompt).toContain("Wait for every category to be resolved");
    expect(prompt).toContain("Keep the entire final response to that one code block");
    const example = prompt.match(/^```json\n([\s\S]+?)\n```$/m)?.[1];
    expect(example).toBeDefined();
    expect(JSON.parse(example!)).toEqual([
      {
        name: "Product name",
        description: "Simple product description.",
        category: "Hair Accessories",
        original_price: 199,
        selling_price: 99,
      },
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Load example" }));
    fireEvent.click(screen.getByRole("button", { name: "Validate & preview" }));

    expect(await screen.findByText("JSON import preview")).toBeVisible();
    const table = screen.getByRole("table");
    expect(within(table).getByText("Pearl Hair Clip")).toBeVisible();
    expect(within(table).getByText("Possible duplicate")).toBeVisible();

    const dialog = screen.getAllByRole("dialog", { hidden: true })[0] as HTMLDialogElement;
    dialog.showModal = () => dialog.setAttribute("open", "");
    dialog.close = () => dialog.removeAttribute("open");

    fireEvent.click(screen.getByRole("button", { name: "Review & confirm" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Import products" }));

    expect(await screen.findByText("JSON import complete")).toBeVisible();
    expect(onCommitted).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "View imported products" }));
    expect(onViewProducts).toHaveBeenCalledOnce();
  });
});
