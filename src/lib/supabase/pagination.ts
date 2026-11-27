import { AppError } from "@/lib/errors/app-error";

const DEFAULT_PAGE_SIZE = 500;

/**
 * Reads all rows from a deterministically ordered Supabase query in pages
 * so large datasets are not truncated by a server-side row cap.
 */
export async function readAllPages<T>(
  query: (start: number, end: number) => PromiseLike<{
    data: T[] | null;
    error: unknown;
  }>,
  errorMessage: string,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<T[]> {
  const rows: T[] = [];
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await query(start, start + pageSize - 1);
    if (error || !data) {
      throw new AppError("DB_ERROR", errorMessage, 500);
    }
    rows.push(...data);
    if (data.length < pageSize) {
      return rows;
    }
  }
}
