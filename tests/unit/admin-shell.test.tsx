import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AdminShell } from "@/components/layouts/admin-shell";

vi.mock("@/features/auth/actions", () => ({
  signOutAdminAction: vi.fn(),
}));

afterEach(() => {
  cleanup();
  document.body.style.overflow = "";
});

it("renders branded mobile navbar, slide-out drawer without bottom nav, and closes on navigation", () => {
  render(
    <AdminShell adminName="Sridevi Owner" adminEmail="owner@example.com" activePath="/admin/products">
      <div>Admin content</div>
    </AdminShell>,
  );

  // No mobile bottom navigation
  expect(screen.queryByRole("navigation", { name: "Mobile admin navigation" })).not.toBeInTheDocument();

  // Desktop sidebar retains all links and highlights active page
  const desktopNav = screen.getByRole("navigation", { name: "Admin navigation" });
  expect(within(desktopNav).getByRole("link", { name: "Products" })).toHaveAttribute("aria-current", "page");

  // Open mobile hamburger drawer
  const menuButton = screen.getByRole("button", { name: "Open admin menu" });
  fireEvent.click(menuButton);
  expect(document.body.style.overflow).toBe("hidden");

  const mobileNav = screen.getByRole("navigation", { name: "Mobile admin navigation" });
  for (const label of ["Dashboard", "Products", "Inventory", "Offers", "Categories", "Branding", "Settings"]) {
    expect(within(mobileNav).getByRole("link", { name: label })).toBeInTheDocument();
  }
  expect(within(mobileNav).getByRole("link", { name: "Products" })).toHaveAttribute("aria-current", "page");

  // Drawer footer includes View Store and Logout
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByRole("link", { name: "View Store" })).toHaveAttribute("href", "/");
  expect(within(dialog).getByRole("button", { name: "Logout" })).toBeInTheDocument();

  // Selecting a navigation link closes the drawer and restores scroll
  fireEvent.click(within(mobileNav).getByRole("link", { name: "Inventory" }));
  expect(screen.queryByRole("navigation", { name: "Mobile admin navigation" })).not.toBeInTheDocument();
  expect(document.body.style.overflow).toBe("");
});
