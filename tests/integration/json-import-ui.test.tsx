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
            counts: { total: 2, new: 1, matchedSku: 0, possibleDuplicate: 1, invalid: 0 },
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
    expect(prompt).toContain('Copy the confirmed product SKU into "sku"');
    expect(prompt).toContain('Omit "sku" for new products');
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
      {
        name: "Updated product name",
        description: "Updated product description.",
        category: "Hair Accessories",
        original_price: 249,
        selling_price: 149,
        sku: "SLC-123",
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

  it("locks the product to its matched SKU and requires a variant before confirmation", async () => {
    const productId = "22222222-2222-4222-8222-222222222222";
    const variantId = "33333333-3333-4333-8333-333333333333";
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ success: true, data: {
        operationId: "11111111-1111-4111-8111-111111111111",
        items: [{
          index: 1, sku: "SLC-050", name: "New name", description: "Updated.",
          originalPrice: 499, sellingPrice: 299, category: null, importStatus: "sku_match",
          resolution: "update_existing", targetProductId: productId, errors: [], duplicateInBatch: false,
          matches: [{
            productId, sku: "SLC-050", name: "Old name", status: "published", categoryName: null,
            variants: [{ id: variantId, name: "Small", sku: "SLC-050-V001" }, { id: "large", name: "Large", sku: "SLC-050-V002" }],
          }],
        }],
        counts: { total: 1, new: 0, matchedSku: 1, possibleDuplicate: 0, invalid: 0 },
      } }))
      .mockResolvedValueOnce(Response.json({ success: true, data: { created: 0, updated: 1, skipped: 0, failed: 0 } }));
    vi.stubGlobal("fetch", fetchMock);
    render(<ProductImport embedded categoryNames={[]} onCommitted={async () => {}} onError={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: "JSON" }));
    fireEvent.click(screen.getByRole("button", { name: "Load example" }));
    fireEvent.click(screen.getByRole("button", { name: "Validate & preview" }));
    expect(await screen.findByText("Updates SLC-050")).toBeVisible();
    const action = screen.getByRole("combobox", { name: "Import action for New name" });
    expect(action).toHaveValue("update_existing");
    expect(within(action).queryByRole("option", { name: "Create as a new draft" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Target product for New name" })).not.toBeInTheDocument();
    const confirm = screen.getByRole("button", { name: "Review & confirm" });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByRole("combobox", { name: "Target variant for New name" }), { target: { value: variantId } });
    expect(confirm).toBeEnabled();
    const dialog = screen.getAllByRole("dialog", { hidden: true })[0] as HTMLDialogElement;
    dialog.showModal = () => dialog.setAttribute("open", "");
    dialog.close = () => dialog.removeAttribute("open");
    fireEvent.click(confirm);
    fireEvent.click(within(dialog).getByRole("button", { name: "Import products" }));
    await screen.findByText("JSON import complete");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).items[0]).toMatchObject({
      sku: "SLC-050", targetProductId: productId, targetVariantId: variantId, resolution: "update_existing",
    });
  });
});
