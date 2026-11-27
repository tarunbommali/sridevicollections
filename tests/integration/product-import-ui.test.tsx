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
    expect(screen.getByRole("link", { name: "Download Excel Template" })).toHaveAttribute("href", "/api/v1/admin/import/template");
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
    expect(screen.queryByRole("button", { name: "Review and Confirm" })).not.toBeInTheDocument();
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
    expect(screen.queryByRole("button", { name: "Review and Confirm" })).not.toBeInTheDocument();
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
    expect(screen.queryByRole("button", { name: "Review and Confirm" })).not.toBeInTheDocument();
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
    expect(screen.getByRole("button", { name: "Fetch" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Sync" })).toBeVisible();
    expect(screen.getByRole("link", { name: /Open Google Sheet/i })).toBeVisible();
  });
});
