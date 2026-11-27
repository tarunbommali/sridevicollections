import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AnnouncementBanner, countdownParts } from "@/features/announcements/announcement-banner";
import { announcementSchema } from "@/features/announcements/schema";

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const announcement = {
  id: "one", title: "Test promotion", description: "Test message", title_te: null, description_te: null,
  starts_at: "2026-11-01T00:00:00Z", ends_at: null, show_countdown: false, coupon_id: null,
  cta_label: "Shop now", cta_label_te: null, cta_href: "/shop", is_dismissible: true, is_active: true,
};

it("validates scheduling and rejects external destinations", () => {
  expect(announcementSchema.safeParse(announcement).success).toBe(true);
  expect(announcementSchema.safeParse({ ...announcement, show_countdown: true }).success).toBe(false);
  expect(announcementSchema.safeParse({ ...announcement, cta_href: "//example.com" }).success).toBe(false);
  expect(announcementSchema.safeParse({ ...announcement, ends_at: announcement.starts_at }).success).toBe(false);
  const now = Date.parse(announcement.starts_at);
  expect(countdownParts("2026-11-02T02:03:04Z", now)).toEqual([1, 2, 3, 4]);
  expect(countdownParts(announcement.starts_at, now + 1000)).toEqual([0, 0, 0, 0]);
});

it("skips announcement requests while hidden and refreshes when the tab is shown", async () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  const fetch = vi.fn().mockImplementation(() => Promise.resolve(Response.json({
    success: true, data: { announcement },
  })));
  vi.stubGlobal("fetch", fetch);
  render(<AnnouncementBanner />);
  expect(fetch).not.toHaveBeenCalled();
  hidden.mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  expect(await screen.findByText(announcement.title)).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("remembers a dismissed campaign and shows a different campaign", async () => {
  const fetch = vi.fn().mockImplementation(() => Promise.resolve(Response.json({
    success: true, data: { announcement: { ...announcement, couponCode: "TEST" } },
  })));
  vi.stubGlobal("fetch", fetch);
  const first = render(<AnnouncementBanner />);
  expect(await screen.findByText(announcement.title)).toBeVisible();
  expect(screen.getByRole("link", { name: "Shop now" })).toHaveAttribute("href", "/shop");
  fireEvent.click(screen.getByRole("button", { name: "Dismiss announcement" }));
  expect(screen.queryByText(announcement.title)).not.toBeInTheDocument();
  expect(localStorage.getItem("slc_announcement_dismissed_v1:one")).toBe("1");
  first.unmount();
  const restored = render(<AnnouncementBanner />);
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(screen.queryByText(announcement.title)).not.toBeInTheDocument();
  restored.unmount();
  fetch.mockImplementation(() => Promise.resolve(Response.json({
    success: true, data: { announcement: { ...announcement, id: "two", title: "New promotion" } },
  })));
  render(<AnnouncementBanner />);
  expect(await screen.findByText("New promotion")).toBeVisible();
});
