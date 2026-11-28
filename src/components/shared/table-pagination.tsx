"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

interface TablePaginationProps {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  disabled?: boolean;
}

function getPageNumbers(current: number, totalPages: number): number[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const start = Math.max(1, Math.min(current - 2, totalPages - 4));
  return Array.from({ length: 5 }, (_, i) => start + i);
}

export function TablePagination({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  disabled = false,
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(total, safePage * pageSize);
  const pages = getPageNumbers(safePage, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
      <span className="tabular-nums">
        Showing {start}–{end} of {total} {total === 1 ? "record" : "records"}
      </span>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-1.5">
          <span>Rows per page:</span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            disabled={disabled}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="min-h-8 rounded-md border border-border bg-card px-2 text-xs text-foreground"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <nav aria-label="Table pagination" className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="First page"
            disabled={disabled || safePage <= 1}
            onClick={() => onPageChange(1)}
            className="min-h-8 w-8 px-0 normal-case tracking-normal"
          >
            <ChevronsLeft className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Previous page"
            disabled={disabled || safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="min-h-8 w-8 px-0 normal-case tracking-normal"
          >
            <ChevronLeft className="size-3.5" />
          </Button>

          {pages.map((num) => (
            <Button
              key={num}
              type="button"
              variant={num === safePage ? "default" : "outline"}
              size="sm"
              aria-label={`Page ${num}`}
              aria-current={num === safePage ? "page" : undefined}
              disabled={disabled}
              onClick={() => onPageChange(num)}
              className={cn(
                "min-h-8 min-w-8 px-2 text-xs tabular-nums normal-case tracking-normal",
              )}
            >
              {num}
            </Button>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Next page"
            disabled={disabled || safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="min-h-8 w-8 px-0 normal-case tracking-normal"
          >
            <ChevronRight className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Last page"
            disabled={disabled || safePage >= totalPages}
            onClick={() => onPageChange(totalPages)}
            className="min-h-8 w-8 px-0 normal-case tracking-normal"
          >
            <ChevronsRight className="size-3.5" />
          </Button>
        </nav>
      </div>
    </div>
  );
}
