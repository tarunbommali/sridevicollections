import { createEvent, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductImport } from "@/features/products/components/product-import";
import type { ImportPreview } from "@/features/imports/columns";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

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
    expect(screen.getByRole("link", { name: "Download Excel template" })).toHaveAttribute("href", "/api/v1/admin/import/template");
    const file = new File(["sku,variant_sku"], "products.csv");
    const area = screen.getByRole("button", { name: /Drag and drop/ });
    const transfer = { files: [file], types: ["Files"], dropEffect: "none" };
    fireEvent.dragOver(area, { dataTransfer: transfer });
    expect(area.parentElement).toHaveClass("border-primary");
    const drop = createEvent.drop(area, { dataTransfer: transfer });
    fireEvent(area, drop);
    expect(drop.defaultPrevented).toBe(true);
    expect(await screen.findByText("Test item")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Ready for review");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe("/api/v1/admin/import/preview");

    const dialog = screen.getByRole("dialog", { hidden: true }) as HTMLDialogElement;
    dialog.showModal = () => dialog.setAttribute("open", "");
    dialog.close = () => dialog.removeAttribute("open");
    fireEvent.click(screen.getByRole("button", { name: "Review & confirm" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(fetch).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Review & confirm" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save Import" }));
    expect(await screen.findByText(/Import saved/)).toBeVisible();
    expect(fetch.mock.calls[1][0]).toBe("/api/v1/admin/import/commit");
    expect(fetch.mock.calls[1][1].body.get("confirmed")).toBe("true");
    expect(fetch.mock.calls[1][1].body.get("operationId")).toBe(preview.operationId);
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  });

  it("shows workbook errors inline and clears errors when the file is removed", async () => {
    const fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ success: false, error: { message: "The workbook could not be opened." } }),
    });
    vi.stubGlobal("fetch", fetch);
    render(<ProductImport onCommitted={vi.fn()} onError={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Import Products" }));
    const file = new File(["invalid"], "products.xlsx");
    const input = screen.getByLabelText("Product import file");
    expect(input).not.toBeVisible();
    const picker = vi.spyOn(input, "click");
    fireEvent.click(screen.getByRole("button", { name: /Drag and drop/ }));
    expect(picker).toHaveBeenCalledOnce();
    fireEvent.change(input, { target: { files: [file] } });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The workbook could not be opened.");
    expect(screen.getByRole("region", { name: "Product import" })).toContainElement(alert);
    expect(screen.queryByRole("button", { name: "Review & confirm" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove file" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(file.name)).not.toBeInTheDocument();
    expect(input).toHaveValue("");
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("rejects multiple, unsupported, and empty files before requesting a preview", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    render(<ProductImport onCommitted={vi.fn()} onError={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Import Products" }));
    const input = screen.getByLabelText("Product import file");
    const area = screen.getByRole("button", { name: /Drag and drop/ });
    const unsupported = new File(["contents"], "products.txt");
    const empty = new File([], "empty.csv");
    fireEvent.drop(area, { dataTransfer: { files: [unsupported, empty] } });
    expect(screen.getByRole("alert")).toHaveTextContent("Select one file at a time.");
    fireEvent.drop(area, { dataTransfer: { files: [unsupported] } });
    expect(screen.getByRole("alert")).toHaveTextContent("Only CSV");
    fireEvent.change(input, { target: { files: [empty] } });
    expect(screen.getByRole("alert")).toHaveTextContent("This file is empty.");
    expect(screen.queryByRole("button", { name: "Review & confirm" })).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("clears the previous preview on removal and replacement", async () => {
    const preview = {
      operationId: "17171717-1717-4717-8717-171717171717",
      rows: [{ rowNumber: 2, name: "Original product", action: "create_draft", errors: [] }],
      counts: { created: 1, updated: 0, invalid: 0, skipped: 0 },
      committed: false,
    };
    const fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: preview }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: preview }) })
      .mockResolvedValueOnce({ ok: false, json: async () => ({
        success: false, error: { message: "Import exceeds the maximum of 5000 rows." },
      }) });
    vi.stubGlobal("fetch", fetch);
    render(<ProductImport onCommitted={vi.fn()} onError={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Import Products" }));
    const input = screen.getByLabelText("Product import file");
    const first = new File(["data"], "first.csv");
    fireEvent.change(input, { target: { files: [first] } });
    expect(await screen.findByText("Original product")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Remove file" }));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    fireEvent.change(input, { target: { files: [first] } });
    expect(await screen.findByText("Original product")).toBeVisible();
    const picker = vi.spyOn(input, "click");
    fireEvent.click(screen.getByRole("button", { name: "Replace file" }));
    expect(picker).toHaveBeenCalledOnce();
    expect(screen.getByText("Original product")).toBeVisible();
    fireEvent.change(input, { target: { files: [new File(["new data"], "second.xlsx")] } });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("5000 rows");
    expect(screen.queryByRole("button", { name: "Review & confirm" })).not.toBeInTheDocument();
    expect(fetch.mock.calls[2][1].body.get("file").name).toBe("second.xlsx");
  });

  it("shows Fetch and Sync buttons when Google Sheet URL is configured", () => {
    render(
      <ProductImport
        onCommitted={vi.fn()}
        onError={vi.fn()}
        initialGoogleSheet={{
          url: "https://docs.google.com/spreadsheets/d/1IAmNSP2kRq3dn_ae3PGLB-VfckRYTrpu51M7Wwm0n7U/edit#gid=0",
          lastFetchedAt: null,
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Import Products" }));
    fireEvent.click(screen.getByRole("tab", { name: "Google Sheets" }));
    expect(screen.getByRole("button", { name: "Fetch from sheet" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Copy data to sheet" })).toBeVisible();
    expect(screen.getByRole("link", { name: /Open sheet/i })).toBeVisible();
  });

  it("displays all 20 columns, filters results, highlights changes, and closes preview without clearing sheet URL", async () => {
    const preview: ImportPreview = {
      operationId: "18181818-1818-4818-8818-181818181818",
      rows: [
        {
          rowNumber: 2,
          sku: "SLC-001",
          variantSku: "SLC-001-V001",
          name: "Pearl Necklace",
          category: "Jewellery",
          originalPrice: "299",
          stockQuantity: "25",
          imageFilename: "pearl.jpg",
          values: {
            sku: "SLC-001",
            name: "Pearl Necklace",
            category: "Jewellery",
            brand: "Sridevi",
            description: "Handcrafted pearl necklace",
            variant_sku: "SLC-001-V001",
            variant_name: "Gold",
            selling_unit: "piece",
            units_per_pack: "1",
            purchase_cost: "150",
            original_price: "299",
            stock_quantity: "25",
            low_stock_threshold: "5",
            requires_expiry: "false",
            expiry_date: "",
            is_featured: "true",
            is_clearance: "false",
            is_best_deal: "false",
            status: "published",
            image_filename: "pearl.jpg",
          },
          previousValues: { stock_quantity: "10" },
          changedColumns: ["stock_quantity"],
          action: "update",
          errors: [],
        },
        {
          rowNumber: 3,
          sku: "SLC-002",
          variantSku: "SLC-002-V001",
          name: "Hair Clip",
          category: "Hair Accessories",
          originalPrice: "",
          stockQuantity: "0",
          imageFilename: "",
          values: {
            sku: "SLC-002",
            name: "Hair Clip",
            category: "Hair Accessories",
            stock_quantity: "0",
            requires_expiry: "false",
          },
          action: "skipped",
          errors: [],
        },
      ],
      counts: { created: 0, updated: 1, invalid: 0, skipped: 1 },
      stockMovementsRecorded: 0,
      committed: false,
    };
    const unchangedPreview: ImportPreview = {
      ...preview,
      rows: [{ ...preview.rows[1], rowNumber: 2 }],
      counts: { created: 0, updated: 0, invalid: 0, skipped: 1 },
    };
    const fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: preview }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: unchangedPreview }) });
    vi.stubGlobal("fetch", fetch);

    render(
      <ProductImport
        onCommitted={vi.fn()}
        onError={vi.fn()}
        initialGoogleSheet={{
          url: "https://docs.google.com/spreadsheets/d/1IAmNSP2kRq3dn_ae3PGLB-VfckRYTrpu51M7Wwm0n7U/edit#gid=0",
          lastFetchedAt: null,
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Import Products" }));
    fireEvent.click(screen.getByRole("tab", { name: "Google Sheets" }));
    fireEvent.click(screen.getByRole("button", { name: "Fetch from sheet" }));

    expect(await screen.findByText("Pearl Necklace")).toBeVisible();
    for (const header of [
      "Row", "SKU", "Name", "Category", "Brand", "Description", "Variant SKU",
      "Variant name", "Selling unit", "Units per pack", "Purchase cost",
      "Original price", "Stock quantity", "Low stock threshold", "Requires expiry",
      "Expiry date", "Featured", "Clearance", "Best deal", "Product status", "Image filename", "Import status",
    ]) {
      expect(screen.getByRole("columnheader", { name: header })).toBeInTheDocument();
    }

    // Changed value diff and zero/No preservation
    const table = screen.getByRole("table");
    expect(within(table).getByText("10")).toBeInTheDocument();
    expect(within(table).getByText("25")).toBeInTheDocument();
    expect(within(table).getByText("0")).toBeInTheDocument();
    expect(within(table).getAllByText("No").length).toBeGreaterThan(0);

    // Filter to Updated only
    fireEvent.click(screen.getByRole("button", { name: /^Updated/ }));
    expect(screen.queryByText("Hair Clip")).not.toBeInTheDocument();
    expect(screen.getByText(/Showing 1 of 1 records/)).toBeInTheDocument();

    // Close preview preserves Google Sheet controls
    fireEvent.click(screen.getAllByRole("button", { name: "Close preview" })[0]);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fetch from sheet" })).toBeVisible();

    // Fetch again -> no changes state
    fireEvent.click(screen.getByRole("button", { name: "Fetch from sheet" }));
    expect(await screen.findByText("Your catalogue is up to date. No changes to import.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Review & confirm" })).toBeDisabled();
  });
});
