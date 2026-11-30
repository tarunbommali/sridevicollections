"use client";

import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useGalleryUploadLinkedRevision } from "@/features/images/components/gallery-uploads-provider";
import {
  ChevronDown,
  ChevronRight,
  Columns3,
  Download,
  ImageIcon,
  MoreVertical,
  Package,
  Plus,
  Search,
  Upload,
} from "lucide-react";
import { ProductErrorToast } from "./product-error-toast";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { FilterBottomSheet, FilterChip, FilterOptionList } from "@/components/shared/filter-bottom-sheet";
import { Button } from "@/components/ui/button";
import { TablePagination } from "@/components/shared/table-pagination";
import { ProductRowActions } from "./product-row-actions";
import { ProductMergeDialog } from "./product-merge-dialog";
import { ProductConvertVariantDialog } from "./product-convert-variant-dialog";
import type { CategoryRow } from "@/features/categories/service";
import type { ProductWithVariants, VariantRow } from "@/features/products/service";
import type { ProductStatusAction } from "@/features/products/schemas";
import { cn } from "@/lib/utils";
import { cloudinaryScaledImage } from "@/lib/cloudinary/delivery";

const ProductImport = dynamic(() => import("./product-import").then((module) => module.ProductImport), {
  loading: () => <p role="status" className="text-sm text-muted-foreground">Loading import tools…</p>,
});
const ProductGallery = dynamic(() => import("@/features/images/components/product-gallery").then((module) => module.ProductGallery));

interface ProductListProps {
  initialProducts: ProductWithVariants[];
  initialTotal?: number;
  serverPaginated?: boolean;
  initialTab?: "products" | "import" | "gallery";
  categories: CategoryRow[];
  initialGoogleSheet?: { url: string | null; lastFetchedAt: string | null };
  galleryTarget?: { id: string; name: string };
}

type OptionalProductColumn =
  | "status"
  | "category"
  | "variants"
  | "brand"
  | "description"
  | "variant_sku"
  | "variant_name"
  | "selling_unit"
  | "units_per_pack"
  | "purchase_cost"
  | "original_price"
  | "selling_price"
  | "stock_quantity"
  | "low_stock_threshold"
  | "requires_expiry"
  | "expiry_date"
  | "is_featured"
  | "is_clearance"
  | "is_best_deal"
  | "image";

const OPTIONAL_COLUMNS: Array<{
  id: OptionalProductColumn;
  label: string;
  widthClass: string;
  numeric?: boolean;
}> = [
  { id: "status", label: "Product status", widthClass: "w-[120px] min-w-[120px]" },
  { id: "category", label: "Category", widthClass: "w-[150px] min-w-[150px]" },
  { id: "variants", label: "Variants", widthClass: "w-[120px] min-w-[120px]" },
  { id: "brand", label: "Brand", widthClass: "w-[120px] min-w-[120px]" },
  { id: "description", label: "Description", widthClass: "w-[220px] min-w-[220px]" },
  { id: "variant_sku", label: "Variant SKU", widthClass: "w-[140px] min-w-[140px]" },
  { id: "variant_name", label: "Variant name", widthClass: "w-[130px] min-w-[130px]" },
  { id: "selling_unit", label: "Selling unit", widthClass: "w-[100px] min-w-[100px]" },
  { id: "units_per_pack", label: "Units per pack", widthClass: "w-[110px] min-w-[110px]", numeric: true },
  { id: "purchase_cost", label: "Purchase cost", widthClass: "w-[115px] min-w-[115px]", numeric: true },
  { id: "original_price", label: "Original price", widthClass: "w-[115px] min-w-[115px]", numeric: true },
  { id: "selling_price", label: "Selling price", widthClass: "w-[115px] min-w-[115px]", numeric: true },
  { id: "stock_quantity", label: "Stock quantity", widthClass: "w-[115px] min-w-[115px]", numeric: true },
  { id: "low_stock_threshold", label: "Low stock threshold", widthClass: "w-[135px] min-w-[135px]", numeric: true },
  { id: "requires_expiry", label: "Requires expiry", widthClass: "w-[120px] min-w-[120px]" },
  { id: "expiry_date", label: "Expiry date", widthClass: "w-[120px] min-w-[120px]" },
  { id: "is_featured", label: "Featured", widthClass: "w-[95px] min-w-[95px]" },
  { id: "is_clearance", label: "Clearance", widthClass: "w-[95px] min-w-[95px]" },
  { id: "is_best_deal", label: "Best deal", widthClass: "w-[95px] min-w-[95px]" },
  { id: "image", label: "Image", widthClass: "w-[160px] min-w-[160px]" },
];

const PRODUCT_STATUS_LABELS: Record<string, string> = {
  all: "All statuses",
  draft: "Draft",
  published: "Published",
  unpublished: "Unpublished",
  archived: "Archived",
};

const ALL_OPTIONAL_COLUMN_IDS = OPTIONAL_COLUMNS.map((c) => c.id);

function formatOptionalText(value: string | null | undefined): string {
  return value && value.trim() !== "" ? value : "—";
}

function formatOptionalNumber(value: number | null | undefined, prefix = ""): string {
  return value === null || value === undefined ? "—" : `${prefix}${value}`;
}

function formatBoolean(value: boolean | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return value ? "Yes" : "No";
}

function ProductStatusBadge({ status }: { status: string }) {
  const tone =
    status === "published"
      ? "bg-emerald-100 text-emerald-800"
      : status === "archived"
        ? "bg-muted text-muted-foreground"
        : "bg-amber-100 text-amber-800";
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize", tone)}>
      {status}
    </span>
  );
}

export function ProductList({
  initialProducts,
  initialTotal,
  serverPaginated = false,
  initialTab = "products",
  categories,
  initialGoogleSheet,
  galleryTarget,
}: ProductListProps) {
  const [activeTab, setActiveTab] = useState<"products" | "import" | "gallery">(initialTab);
  const [importBusy, setImportBusy] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [mobileFilterSection, setMobileFilterSection] = useState<"category" | "status">("category");
  const [draftStatus, setDraftStatus] = useState("all");
  const [draftCategory, setDraftCategory] = useState("");
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<OptionalProductColumn>>(
    () => new Set(ALL_OPTIONAL_COLUMN_IDS),
  );
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(() => new Set());
  const [expandedDescId, setExpandedDescId] = useState<string | null>(null);
  const [mergeSource, setMergeSource] = useState<ProductWithVariants | null>(null);
  const [convertSource, setConvertSource] = useState<ProductWithVariants | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    message: string;
    productId: string;
    sku: string;
  } | null>(null);

  const downloadMenuRef = useRef<HTMLDivElement>(null);
  const columnsMenuRef = useRef<HTMLDivElement>(null);

  const [products, setProducts] = useState<ProductWithVariants[]>(initialProducts);
  const [total, setTotal] = useState<number>(initialTotal ?? initialProducts.length);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loadingPage, setLoadingPage] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const hasMounted = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!downloadOpen && !columnsOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (downloadOpen && downloadMenuRef.current && !downloadMenuRef.current.contains(target)) {
        setDownloadOpen(false);
      }
      if (columnsOpen && columnsMenuRef.current && !columnsMenuRef.current.contains(target)) {
        setColumnsOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDownloadOpen(false);
        setColumnsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [downloadOpen, columnsOpen]);

  async function fetchProductsPage(params: {
    page: number;
    pageSize: number;
    search: string;
    status: string;
    categoryId: string;
  }) {
    setLoadingPage(true);
    try {
      const qs = new URLSearchParams({
        page: String(params.page),
        pageSize: String(params.pageSize),
      });
      if (params.search.trim()) qs.set("search", params.search.trim());
      if (params.status !== "all") qs.set("status", params.status);
      if (params.categoryId) qs.set("categoryId", params.categoryId);

      const res = await fetch(`/api/v1/admin/products?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setProducts(json.data.products);
        setTotal(json.data.total ?? json.data.products.length);
        setSelectedIds([]);
        return;
      }
      setError(json.error?.message ?? "Failed to load products.");
    } catch {
      setError("Could not load products. Please try again.");
    } finally {
      setLoadingPage(false);
    }
  }

  useEffect(() => {
    if (!serverPaginated) return;
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }
    void fetchProductsPage({
      page,
      pageSize,
      search: debouncedSearch,
      status: statusFilter,
      categoryId: categoryFilter,
    });
  }, [serverPaginated, page, pageSize, debouncedSearch, statusFilter, categoryFilter]);

  async function refreshProducts() {
    if (serverPaginated) {
      await fetchProductsPage({
        page,
        pageSize,
        search: debouncedSearch,
        status: statusFilter,
        categoryId: categoryFilter,
      });
      return;
    }
    const refreshed = await fetch("/api/v1/admin/products");
    const refreshedJson = await refreshed.json();
    if (refreshed.ok && refreshedJson.success) {
      setProducts(refreshedJson.data.products);
      setTotal(refreshedJson.data.total ?? refreshedJson.data.products.length);
      setSelectedIds([]);
      return;
    }
    throw new Error("Could not refresh products.");
  }

  const linkedUploadRevision = useGalleryUploadLinkedRevision();
  const lastLinkedUploadRevision = useRef(linkedUploadRevision);
  const refreshAfterUpload = useEffectEvent(() => { void refreshProducts().catch(() => {}); });
  useEffect(() => {
    if (linkedUploadRevision === lastLinkedUploadRevision.current) return;
    lastLinkedUploadRevision.current = linkedUploadRevision;
    refreshAfterUpload();
  }, [linkedUploadRevision]);

  async function handleDownloadExcel() {
    if (downloading) return;
    setDownloadOpen(false);
    setDownloading(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/admin/export/products?format=xlsx", {
        cache: "no-store",
      });
      if (!response.ok) {
        setError("Could not download the latest product catalogue.");
        return;
      }
      const blob = await response.blob();
      const today = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `sridevi-products-${today}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Could not download the latest product catalogue.");
    } finally {
      setDownloading(false);
    }
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const searchTerm = search.trim().toLowerCase();

  const clientFiltered = serverPaginated
    ? products
    : products.filter((product) => {
        if (categoryFilter && product.category_id !== categoryFilter) return false;
        if (statusFilter !== "all" && product.status !== statusFilter) {
          return false;
        }
        return (
          !searchTerm ||
          product.name.toLowerCase().includes(searchTerm) ||
          product.sku.toLowerCase().includes(searchTerm) ||
          product.variants.some((variant) => variant.sku.toLowerCase().includes(searchTerm))
        );
      });

  const effectiveTotal = serverPaginated ? total : clientFiltered.length;
  const totalPages = Math.max(1, Math.ceil(effectiveTotal / pageSize));
  const safePage = Math.min(page, totalPages);
  const displayedRows = serverPaginated
    ? products
    : clientFiltered.slice((safePage - 1) * pageSize, safePage * pageSize);

  async function handleStatusAction(id: string, action: ProductStatusAction) {
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/products/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Status update failed.");
        return;
      }
      setProducts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...json.data.product } : item,
        ),
      );
    } catch {
      setError("Couldn’t confirm the status update. Refresh the list and check before trying again.");
    }
  }

  async function handleBulkAction(action: ProductStatusAction) {
    if (selectedIds.length === 0) return;
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/products/bulk-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: selectedIds, action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Bulk action failed.");
        return;
      }
    } catch {
      setError("Couldn’t confirm the bulk update. Refresh the list and check before trying again.");
      return;
    }
    try {
      await refreshProducts();
    } catch {
      setError("Product statuses were saved. Refresh the page to update the list.");
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  const allVisibleSelected =
    displayedRows.length > 0 && displayedRows.every((product) => selectedIds.includes(product.id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      const visibleSet = new Set(displayedRows.map((product) => product.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) =>
        Array.from(new Set([...prev, ...displayedRows.map((product) => product.id)])),
      );
    }
  }

  function toggleColumn(id: OptionalProductColumn) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleExpandVariants(productId: string) {
    setExpandedProducts((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  }

  const activeOptionalColumns = OPTIONAL_COLUMNS.filter((col) => visibleColumns.has(col.id));

  function renderAttributeCell(
    columnId: OptionalProductColumn,
    product: ProductWithVariants,
    variant: VariantRow | null,
    isMultiVariantParent: boolean,
  ) {
    switch (columnId) {
      case "status":
        return <ProductStatusBadge status={product.status} />;
      case "category":
        return (
          <span className="text-muted-foreground">
            {product.category_id ? (categoryMap.get(product.category_id) ?? "Unknown") : "Unassigned"}
          </span>
        );
      case "variants": {
        const count = product.variants.length;
        if (count <= 1) {
          return <span className="tabular-nums text-muted-foreground">{count}</span>;
        }
        const expanded = expandedProducts.has(product.id);
        return (
          <button
            type="button"
            onClick={() => toggleExpandVariants(product.id)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/10"
          >
            {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
            <span>{count} variants</span>
          </button>
        );
      }
      case "brand":
        return formatOptionalText(product.brand);
      case "description": {
        const desc = product.description ?? "";
        if (!desc) return <span className="text-muted-foreground">—</span>;
        if (desc.length <= 48) return desc;
        const expanded = expandedDescId === product.id;
        return (
          <div>
            <span title={desc} className={expanded ? "whitespace-pre-wrap break-words" : "line-clamp-1"}>
              {desc}
            </span>
            <button
              type="button"
              onClick={() => setExpandedDescId(expanded ? null : product.id)}
              className="mt-0.5 text-[11px] font-medium text-primary hover:underline"
            >
              {expanded ? "Show less" : "View full"}
            </button>
          </div>
        );
      }
      case "variant_sku":
        return isMultiVariantParent ? <span className="text-muted-foreground">Multiple</span> : formatOptionalText(variant?.sku);
      case "variant_name":
        return isMultiVariantParent ? <span className="text-muted-foreground">Multiple</span> : formatOptionalText(variant?.name);
      case "selling_unit":
        return isMultiVariantParent ? <span className="text-muted-foreground">—</span> : formatOptionalText(variant?.selling_unit);
      case "units_per_pack":
        return isMultiVariantParent ? "—" : formatOptionalNumber(variant?.units_per_pack);
      case "purchase_cost":
        return isMultiVariantParent ? "—" : formatOptionalNumber(variant?.purchase_cost, "₹");
      case "original_price":
        return isMultiVariantParent ? "—" : formatOptionalNumber(variant?.original_price, "₹");
      case "selling_price":
        return isMultiVariantParent ? "—" : formatOptionalNumber(variant?.selling_price, "₹");
      case "stock_quantity":
        return isMultiVariantParent ? "—" : formatOptionalNumber(variant?.stock_quantity);
      case "low_stock_threshold":
        return isMultiVariantParent ? "—" : formatOptionalNumber(variant?.low_stock_threshold);
      case "requires_expiry":
        return formatBoolean(product.requires_expiry);
      case "expiry_date":
        return isMultiVariantParent ? "—" : formatOptionalText(variant?.expiry_date);
      case "is_featured":
        return formatBoolean(product.is_featured);
      case "is_clearance":
        return formatBoolean(product.is_clearance);
      case "is_best_deal":
        return formatBoolean(product.is_best_deal);
      case "image":
        return isMultiVariantParent ? "—" : formatOptionalText(variant?.import_image_filename);
    }
  }

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) + (categoryFilter ? 1 : 0);
  const draftFilterCount =
    (draftStatus !== "all" ? 1 : 0) + (draftCategory ? 1 : 0);

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="md:hidden">
        <Breadcrumb
          items={
            activeTab !== "products"
              ? [
                  { label: "Home", href: "/admin" },
                  { label: "Products", href: "/admin/products" },
                  { label: activeTab === "gallery" ? "Product Gallery" : "Import" },
                ]
              : [
                  { label: "Home", href: "/admin" },
                  { label: "Products" },
                ]
          }
        />
      </div>
      <ProductErrorToast error={error} onDismiss={() => setError(null)} />

      {/* Products / Import workflow tabs */}
      <div role="tablist" aria-label="Products sections" className="flex flex-wrap gap-2 border-b border-border">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "products"}
          disabled={importBusy}
          onClick={() => setActiveTab("products")}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors disabled:opacity-50",
            activeTab === "products"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          <Package aria-hidden="true" className="size-4" />
          Products
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "import"}
          disabled={importBusy}
          onClick={() => setActiveTab("import")}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors disabled:opacity-50",
            activeTab === "import"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          <Upload aria-hidden="true" className="size-4" />
          Import
        </button>
        <button type="button" role="tab" aria-selected={activeTab === "gallery"} disabled={importBusy}
          onClick={() => setActiveTab("gallery")}
          className={cn("inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium transition-colors disabled:opacity-50",
            activeTab === "gallery" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
          Product Gallery
        </button>
      </div>

      {activeTab === "products" ? (
        <div className="flex min-h-0 flex-col gap-3">
          {/* Unified responsive toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <label className="relative min-w-0 flex-1 md:min-w-56">
                <span className="sr-only">Search products</span>
                <Search aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by name, product SKU, or variant SKU"
                  aria-label="Search products"
                  className="min-h-11 w-full rounded-lg border border-border bg-card pr-3 pl-9 text-sm md:min-h-10"
                />
              </label>

              <FilterBottomSheet
                triggerLabel={activeFilterCount ? `Filters (${activeFilterCount})` : "Filters"}
                activeCount={activeFilterCount}
                draftCount={draftFilterCount}
                sections={[
                  { id: "category", label: "Category", hasSelection: Boolean(draftCategory) },
                  { id: "status", label: "Product status", hasSelection: draftStatus !== "all" },
                ]}
                activeSection={mobileFilterSection}
                onSectionChange={setMobileFilterSection}
                onOpen={() => {
                  setDraftCategory(categoryFilter);
                  setDraftStatus(statusFilter);
                  setMobileFilterSection("category");
                }}
                onClear={() => {
                  setDraftCategory("");
                  setDraftStatus("all");
                }}
                onApply={() => {
                  setCategoryFilter(draftCategory);
                  setStatusFilter(draftStatus);
                  setPage(1);
                }}
                hasChanges={() =>
                  draftCategory !== categoryFilter || draftStatus !== statusFilter
                }
                triggerClassName="md:hidden"
                desktopBreakpointQuery="(min-width: 48rem)"
              >
                {mobileFilterSection === "category" && (
                  <FilterOptionList
                    options={[
                      { value: "", label: "All categories" },
                      ...categories.map((category) => ({ value: category.id, label: category.name })),
                    ]}
                    selectedValue={draftCategory}
                    onSelect={setDraftCategory}
                  />
                )}
                {mobileFilterSection === "status" && (
                  <FilterOptionList
                    options={Object.entries(PRODUCT_STATUS_LABELS).map(([value, label]) => ({
                      value,
                      label,
                    }))}
                    selectedValue={draftStatus}
                    onSelect={setDraftStatus}
                  />
                )}
              </FilterBottomSheet>

              <div className="relative md:hidden">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="More product actions"
                  aria-expanded={mobileMoreOpen}
                  onClick={() => setMobileMoreOpen((prev) => !prev)}
                  className="min-h-11 rounded-lg normal-case tracking-normal"
                >
                  <MoreVertical aria-hidden="true" className="size-4" />
                </Button>
                {mobileMoreOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 z-30 mt-1.5 w-52 rounded-lg border border-border bg-card p-1 shadow-lg"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      disabled={downloading}
                      onClick={() => {
                        setMobileMoreOpen(false);
                        void handleDownloadExcel();
                      }}
                      className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
                    >
                      <Download aria-hidden="true" className="size-4 text-primary" />
                      <span>{downloading ? "Preparing Excel..." : "Download Excel"}</span>
                    </button>
                  </div>
                )}
              </div>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="hidden min-h-10 rounded-lg border border-border bg-card px-3 text-sm md:block"
              >
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="unpublished">Unpublished</option>
                <option value="archived">Archived</option>
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by category"
                className="hidden min-h-10 max-w-full rounded-lg border border-border bg-card px-3 text-sm md:block"
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </div>

            <div className="hidden flex-wrap items-center gap-2 md:flex">
              <div ref={columnsMenuRef} className="relative">
                <Button
                  type="button"
                  variant="outline"
                  aria-haspopup="menu"
                  aria-expanded={columnsOpen}
                  onClick={() => setColumnsOpen((prev) => !prev)}
                  className="min-h-10 rounded-lg normal-case tracking-normal"
                >
                  <Columns3 aria-hidden="true" className="size-4" />
                  <span>Columns</span>
                </Button>
                {columnsOpen && (
                  <div
                    role="dialog"
                    aria-label="Visible columns"
                    className="absolute right-0 z-30 mt-1.5 w-64 rounded-lg border border-border bg-card p-3 shadow-lg"
                  >
                    <div className="mb-2 flex items-center justify-between text-xs font-semibold text-foreground">
                      <span>Visible columns</span>
                      <span className="tabular-nums text-muted-foreground">
                        {visibleColumns.size}/{ALL_OPTIONAL_COLUMN_IDS.length}
                      </span>
                    </div>
                    <div className="admin-table-scroll max-h-60 space-y-1 pr-1">
                      {OPTIONAL_COLUMNS.map((col) => (
                        <label
                          key={col.id}
                          className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-muted"
                        >
                          <input
                            type="checkbox"
                            checked={visibleColumns.has(col.id)}
                            onChange={() => toggleColumn(col.id)}
                            className="size-3.5"
                          />
                          <span>{col.label}</span>
                        </label>
                      ))}
                    </div>
                    <div className="mt-2.5 flex justify-between gap-2 border-t border-border pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-8 flex-1 text-xs normal-case tracking-normal"
                        onClick={() => setVisibleColumns(new Set(ALL_OPTIONAL_COLUMN_IDS))}
                      >
                        Reset default
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-8 flex-1 text-xs normal-case tracking-normal"
                        onClick={() => setVisibleColumns(new Set(ALL_OPTIONAL_COLUMN_IDS))}
                      >
                        Show all
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div ref={downloadMenuRef} className="relative">
                <Button
                  type="button"
                  variant="outline"
                  aria-haspopup="menu"
                  aria-expanded={downloadOpen}
                  disabled={downloading}
                  onClick={() => setDownloadOpen((prev) => !prev)}
                  className="min-h-10 rounded-lg normal-case tracking-normal"
                >
                  <Download aria-hidden="true" className="size-4" />
                  <span>{downloading ? "Preparing..." : "Download"}</span>
                  <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
                </Button>
                {downloadOpen && (
                  <div
                    role="menu"
                    aria-label="Download options"
                    className="absolute right-0 z-30 mt-1.5 w-60 rounded-lg border border-border bg-card p-1 shadow-lg"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleDownloadExcel()}
                      className="flex w-full flex-col items-start rounded-md px-3 py-2 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <span className="font-medium text-foreground">Download Excel</span>
                      <span className="text-xs text-muted-foreground">
                        Latest product data (.xlsx)
                      </span>
                    </button>
                  </div>
                )}
              </div>

              <Link
                href="/admin/products/new"
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                New product
              </Link>
            </div>
          </div>

          {/* Mobile active filter chips + count + New product row */}
          <div className="space-y-2 md:hidden">
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {categoryFilter && (
                  <FilterChip
                    label={categoryMap.get(categoryFilter) ?? "Category"}
                    onRemove={() => {
                      setCategoryFilter("");
                      setPage(1);
                    }}
                  />
                )}
                {statusFilter !== "all" && (
                  <FilterChip
                    label={PRODUCT_STATUS_LABELS[statusFilter] ?? statusFilter}
                    onRemove={() => {
                      setStatusFilter("all");
                      setPage(1);
                    }}
                  />
                )}
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                {effectiveTotal} {effectiveTotal === 1 ? "product" : "products"}
              </p>
              <Link
                href="/admin/products/new"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                <Plus aria-hidden="true" className="size-4" />
                <span>New product</span>
              </Link>
            </div>
          </div>

          {selectedIds.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-accent/50 px-4 py-2 text-sm">
              <span className="font-medium">{selectedIds.length} selected</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="normal-case tracking-normal"
                onClick={() => handleBulkAction("publish")}
              >
                Publish
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="normal-case tracking-normal"
                onClick={() => handleBulkAction("unpublish")}
              >
                Unpublish
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="normal-case tracking-normal"
                onClick={() => handleBulkAction("archive")}
              >
                Archive
              </Button>
            </div>
          ) : null}

          {/* Spreadsheet-style Products table on desktop, compact list on mobile */}
          <div role="region" aria-label="Product table" tabIndex={0}
            className="min-w-0 rounded-xl border border-border bg-card max-md:overflow-hidden md:admin-table-scroll md:max-h-[min(62dvh,36rem)] md:overflow-auto">
            <table className="block w-full border-collapse text-left text-sm md:table md:min-w-max">
              <thead className="sr-only border-b border-border bg-secondary text-xs font-semibold text-foreground md:not-sr-only md:sticky md:top-0 md:z-20 md:table-header-group">
                <tr>
                  <th className="w-11 min-w-11 bg-secondary px-3 py-2.5 md:sticky md:left-0 md:z-30">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      disabled={displayedRows.length === 0}
                      aria-label="Select all visible products"
                      className="size-4"
                    />
                  </th>
                  <th className="w-[230px] min-w-[230px] bg-secondary px-3 py-2.5 md:sticky md:left-11 md:z-30">
                    Product
                  </th>
                  <th className="w-[88px] min-w-[88px] bg-secondary px-2 py-2.5 md:sticky md:left-[274px] md:z-30 md:border-r md:border-border">
                    Actions
                  </th>
                  {activeOptionalColumns.map((col) => (
                    <th
                      key={col.id}
                      className={cn(
                        "whitespace-nowrap bg-secondary px-3 py-2.5",
                        col.widthClass,
                        col.numeric && "text-right",
                      )}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={cn("block divide-y divide-border md:table-row-group", loadingPage && "opacity-60")}>
                {displayedRows.length === 0 ? (
                  <tr className="block md:table-row">
                    <td
                      colSpan={3 + activeOptionalColumns.length}
                      className="block px-4 py-8 text-center text-muted-foreground md:table-cell"
                    >
                      No products found.
                    </td>
                  </tr>
                ) : (
                  displayedRows.flatMap((product) => {
                    const isMulti = product.variants.length > 1;
                    const primaryVariant = product.variants[0] ?? null;
                    const isExpanded = isMulti && expandedProducts.has(product.id);

                    const parentRow = (
                      <tr key={product.id} className="flex items-center gap-2.5 bg-card px-3 py-2.5 align-middle transition-colors hover:bg-muted/40 md:table-row md:min-h-12 md:px-0 md:py-0">
                        <td className="shrink-0 bg-card md:sticky md:left-0 md:z-10 md:w-11 md:min-w-11 md:px-3 md:py-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(product.id)}
                            onChange={() => toggleSelect(product.id)}
                            aria-label={`Select ${product.name}`}
                            className="size-4"
                          />
                        </td>
                        <td className="min-w-0 flex-1 bg-card md:sticky md:left-11 md:z-10 md:w-[230px] md:min-w-[230px] md:px-3 md:py-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <Link href={`/admin/products/${product.id}/edit#product-images`}
                              aria-label={`Open photos for ${product.name}`}
                              className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border bg-muted/40 text-muted-foreground">
                              {product.cover_images?.[0]?.secure_url ? (
                                <Image src={cloudinaryScaledImage(product.cover_images[0].secure_url, 96)} alt="" width={40} height={40} unoptimized className="size-full object-contain"
                                  onError={(event) => {
                                    const original = product.cover_images?.[0]?.secure_url;
                                    if (original && event.currentTarget.src !== original) event.currentTarget.src = original;
                                  }} />
                              ) : <ImageIcon aria-hidden="true" className="size-4" />}
                            </Link>
                            <div className="min-w-0">
                              <Link href={`/admin/products/${product.id}/edit`}
                                className="block truncate font-medium text-foreground hover:text-primary" title={product.name}>
                                {product.name}
                              </Link>
                              <span className="block truncate font-mono text-xs text-muted-foreground">{product.sku}</span>
                            </div>
                          </div>
                        </td>
                        <td className="shrink-0 bg-card md:sticky md:left-[274px] md:z-10 md:w-[88px] md:min-w-[88px] md:border-r md:border-border md:px-2 md:py-2">
                          <ProductRowActions
                            product={product}
                            onStatusAction={handleStatusAction}
                            onMerge={(item) => setMergeSource(item)}
                            onConvertVariant={(item) => setConvertSource(item)}
                          />
                        </td>
                        {activeOptionalColumns.map((col) => (
                          <td
                            key={col.id}
                            className={cn(
                              col.id === "status"
                                ? "shrink-0 md:w-[120px] md:min-w-[120px] md:table-cell md:px-3 md:py-2 md:text-[13px]"
                                : cn("hidden px-3 py-2 text-[13px] md:table-cell", col.widthClass),
                              col.numeric && "text-right tabular-nums",
                            )}
                          >
                            {renderAttributeCell(col.id, product, primaryVariant, isMulti)}
                          </td>
                        ))}
                      </tr>
                    );

                    if (!isExpanded) return [parentRow];

                    const variantRows = product.variants.map((variant) => (
                      <tr
                        key={`${product.id}:${variant.id}`}
                        className="min-h-11 bg-muted/25 align-middle text-xs"
                      >
                        <td className="w-11 min-w-11 bg-[#FAF6F4] px-3 py-2 md:sticky md:left-0 md:z-10" />
                        <td className="w-[230px] min-w-[230px] bg-[#FAF6F4] px-3 py-2 pl-6 max-md:sticky max-md:left-0 max-md:z-10 max-md:border-r max-md:border-border md:sticky md:left-11 md:z-10">
                          <span className="font-medium text-foreground">{variant.name}</span>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {variant.sku}
                          </p>
                        </td>
                        <td className="w-[88px] min-w-[88px] bg-[#FAF6F4] px-2 py-2 md:sticky md:left-[274px] md:z-10 md:border-r md:border-border" />
                        {activeOptionalColumns.map((col) => (
                          <td
                            key={col.id}
                            className={cn(
                              "px-3 py-2 text-[12px]",
                              col.widthClass,
                              col.numeric && "text-right tabular-nums",
                            )}
                          >
                            {col.id === "variants"
                              ? variant.is_default
                                ? "Default"
                                : "Variant"
                              : col.id === "status" ||
                                  col.id === "category" ||
                                  col.id === "brand" ||
                                  col.id === "description" ||
                                  col.id === "requires_expiry" ||
                                  col.id === "is_featured" ||
                                  col.id === "is_clearance" ||
                                  col.id === "is_best_deal"
                                ? "—"
                                : renderAttributeCell(col.id, product, variant, false)}
                          </td>
                        ))}
                      </tr>
                    ));

                    return [parentRow, ...variantRows];
                  })
                )}
              </tbody>
            </table>
          </div>

          {actionNotice && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-950"
            >
              <span>{actionNotice.message}</span>
              <div className="flex items-center gap-3">
                <Link
                  href={`/admin/products/${actionNotice.productId}/edit`}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Open {actionNotice.sku}
                </Link>
                <button
                  type="button"
                  onClick={() => setActionNotice(null)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <TablePagination
            total={effectiveTotal}
            page={safePage}
            pageSize={pageSize}
            disabled={loadingPage}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </div>
      ) : activeTab === "import" ? (
        <ProductImport
          embedded
          categoryNames={categories.map(({ name }) => name)}
          onCommitted={refreshProducts}
          onError={setError}
          onBusyChange={setImportBusy}
          onViewProducts={() => setActiveTab("products")}
          initialGoogleSheet={initialGoogleSheet}
        />
      ) : null}

      {activeTab === "gallery" && <ProductGallery categories={categories} linkToProduct={galleryTarget} onChanged={refreshProducts} onBusyChange={setImportBusy} />}

      {mergeSource && (
        <ProductMergeDialog
          sourceProduct={mergeSource}
          categories={categories}
          onClose={() => setMergeSource(null)}
          onMerged={async ({ targetId, targetSku }) => {
            setMergeSource(null);
            setActionNotice({
              message: "Product merged successfully.",
              productId: targetId,
              sku: targetSku,
            });
            await refreshProducts();
          }}
        />
      )}

      {convertSource && (
        <ProductConvertVariantDialog
          sourceProduct={convertSource}
          onClose={() => setConvertSource(null)}
          onConverted={async ({ parentId, parentSku }) => {
            setConvertSource(null);
            setActionNotice({
              message: "Product converted to variant successfully.",
              productId: parentId,
              sku: parentSku,
            });
            await refreshProducts();
          }}
        />
      )}
    </div>
  );
}
