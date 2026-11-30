import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AdminShell } from "@/components/layouts/admin-shell";

vi.mock("@/features/auth/actions", () => ({
  signOutAdminAction: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.style.overflow = "";
});

it("renders a branded mobile bottom-sheet menu and closes it on navigation", () => {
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

  const menuButton = screen.getByRole("button", { name: "Open admin menu" });
  fireEvent.click(menuButton);
  expect(menuButton).toHaveAttribute("aria-expanded", "true");
  expect(document.body.style.overflow).toBe("hidden");

  const mobileNav = screen.getByRole("navigation", { name: "Mobile admin navigation" });
  for (const label of ["Dashboard", "Products", "Inventory", "Offers", "Categories", "Branding", "Settings"]) {
    expect(within(mobileNav).getByRole("link", { name: label })).toBeInTheDocument();
  }
  expect(within(mobileNav).getByRole("link", { name: "Products" })).toHaveAttribute("aria-current", "page");

  const dialog = screen.getByRole("dialog", { name: "Admin menu" });
  expect(within(dialog).getByRole("button", { name: "Close admin menu" })).toBeVisible();
  expect(within(dialog).getByRole("link", { name: "View Store" })).toHaveAttribute("href", "/");
  expect(within(dialog).getByRole("button", { name: "Logout" })).toBeInTheDocument();

  fireEvent.click(within(mobileNav).getByRole("link", { name: "Inventory" }));
  expect(screen.queryByRole("navigation", { name: "Mobile admin navigation" })).not.toBeInTheDocument();
  expect(document.body.style.overflow).toBe("");
});

it("dismisses the mobile menu by keyboard or when switching to the desktop sidebar", () => {
  const media = new EventTarget();
  vi.stubGlobal("matchMedia", () => media);
  render(
    <AdminShell adminName="Sridevi Owner" activePath="/admin">
      <div>Admin content</div>
    </AdminShell>,
  );
  const menuButton = screen.getByRole("button", { name: "Open admin menu" });
  fireEvent.click(menuButton);
  fireEvent(screen.getByRole("dialog", { name: "Admin menu" }), new Event("cancel", { cancelable: true }));
  expect(menuButton).toHaveAttribute("aria-expanded", "false");
  expect(document.body.style.overflow).toBe("");

  fireEvent.click(menuButton);
  act(() => { media.dispatchEvent(Object.assign(new Event("change"), { matches: true })); });
  expect(screen.queryByRole("dialog", { name: "Admin menu" })).not.toBeInTheDocument();
  expect(document.body.style.overflow).toBe("");
});
