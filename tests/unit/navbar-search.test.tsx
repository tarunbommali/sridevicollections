import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { clearSearchSuggestionsCache, NavbarSearch } from "@/components/shared/navbar-search";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  cleanup();
  clearSearchSuggestionsCache();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("waits 300 ms for the latest query and cancels superseded requests", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn()
    .mockImplementationOnce(() => new Promise<Response>(() => {}))
    .mockResolvedValueOnce(Response.json({ success: true, data: { items: [], collections: [] } }));
  vi.stubGlobal("fetch", fetch);
  const { container } = render(<NavbarSearch />);
  const dialog = container.querySelector("dialog")!;
  dialog.showModal = () => dialog.setAttribute("open", "");
  fireEvent.click(screen.getByRole("button", { name: "Search products" }));
  const input = within(dialog).getByRole("searchbox");
  const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  fireEvent.change(input, { target: { value: "g" } });
  await advance(299);
  fireEvent.change(input, { target: { value: "gift" } });
  await advance(299);
  expect(fetch).not.toHaveBeenCalled();
  await advance(1);
  expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/v1/search-suggestions?search=gift", {
    signal: expect.any(AbortSignal),
  });

  fireEvent.change(input, { target: { value: "gifts" } });
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
  await advance(300);
  expect(within(dialog).getByRole("status")).toHaveTextContent("No matching products or collections.");
  expect(within(dialog).getByRole("link", { name: /View all results/ })).toHaveAttribute("href", "/shop?search=gifts");
});

it("narrows complete prefix results locally without refetching and reuses exact cache", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn().mockResolvedValue(
    Response.json({
      success: true,
      data: {
        items: [
          { id: "1", slug: "gift-box", name: "Gift Box", category: { slug: "gift-items", name: "Gift Items" }, thumbnailUrl: null },
          { id: "2", slug: "gift-bag", name: "Gift Bag", category: { slug: "gift-items", name: "Gift Items" }, thumbnailUrl: null },
        ],
        collections: [{ id: "c1", slug: "gift-items", name: "Gift Items", thumbnailUrl: null }],
      },
    }),
  );
  vi.stubGlobal("fetch", fetch);
  const { container } = render(<NavbarSearch />);
  const dialog = container.querySelector("dialog")!;
  dialog.showModal = () => dialog.setAttribute("open", "");
  fireEvent.click(screen.getByRole("button", { name: "Search products" }));
  const input = within(dialog).getByRole("searchbox");
  const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  fireEvent.change(input, { target: { value: "gift" } });
  await advance(300);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(within(dialog).getByText("Gift Box")).toBeInTheDocument();
  expect(within(dialog).getByText("Gift Bag")).toBeInTheDocument();

  // Typing a more specific query narrows the complete (< 5) prefix results without another fetch
  fireEvent.change(input, { target: { value: "gift box" } });
  await advance(300);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(within(dialog).getByText("Gift Box")).toBeInTheDocument();
  expect(within(dialog).queryByText("Gift Bag")).not.toBeInTheDocument();

  // Returning to "gift" uses the exact cache without refetching
  fireEvent.change(input, { target: { value: "gift" } });
  await advance(300);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(within(dialog).getByText("Gift Bag")).toBeInTheDocument();
});
