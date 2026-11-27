import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductImport } from "@/features/products/components/product-import";
import { ProductList } from "@/features/products/components/product-list";
import type { ImportPreview } from "@/features/imports/columns";

describe("Product import panel", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("previews a dropped file and saves only after the administrator confirms", async () => {
    const preview: ImportPreview = {
      operationId: "17171717-1717-4717-8717-171717171717",
      rows: [{
        rowNumber: 2, sku: "ITEM-1", variantSku: "VAR-1", name: "Test item",
        category: "Jewellery", imageFilename: "", originalPrice: "", stockQuantity: "0",
        action: "create_draft", errors: [],
      }],
      counts: { created: 1, updated: 0, invalid: 0, skipped: 0 },
      stockMovementsRecorded: 1,
      committed: false,
    };
    const fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: preview }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { ...preview, committed: true } }) });
    vi.stubGlobal("fetch", fetch);
    const refresh = vi.fn().mockResolvedValue(undefined);
    render(<ProductImport onCommitted={refresh} onError={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Import Products" }));
    expect(screen.getByRole("link", { name: "Download Excel Template" })).toHaveAttribute("href", "/api/v1/admin/import/template");
    const file = new File(["sku,variant_sku"], "products.csv");
    fireEvent.drop(screen.getByLabelText(/Drag and drop/).parentElement!, { dataTransfer: { files: [file] } });
    expect(await screen.findByText("Test item")).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe("/api/v1/admin/import/preview");

    const dialog = screen.getByRole("dialog", { hidden: true }) as HTMLDialogElement;
    dialog.showModal = () => dialog.setAttribute("open", "");
    dialog.close = () => dialog.removeAttribute("open");
    fireEvent.click(screen.getByRole("button", { name: "Review and Confirm" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(fetch).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Review and Confirm" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save Import" }));
    expect(await screen.findByText(/Import saved/)).toBeVisible();
    expect(fetch.mock.calls[1][0]).toBe("/api/v1/admin/import/commit");
    expect(fetch.mock.calls[1][1].body.get("confirmed")).toBe("true");
    expect(fetch.mock.calls[1][1].body.get("operationId")).toBe(preview.operationId);
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  });

  it("shows import failures in a dismissible notification on the products page", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ success: false, error: { message: "The workbook could not be opened." } }),
    }));
    render(<ProductList initialProducts={[]} categories={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Import Products" }));
    const file = new File(["invalid"], "products.xlsx");
    fireEvent.change(screen.getByLabelText(/Drag and drop/), { target: { files: [file] } });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The workbook could not be opened.");
    expect(alert.parentElement).toHaveClass("fixed");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
