import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StoreLocationStrip } from "@/features/storefront/components/store-location-strip";

let mockLocale: "en" | "te" = "en";

vi.mock("@/components/shared/language-switcher", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/shared/language-switcher")>();
  return {
    ...actual,
    useLocale: () => mockLocale,
  };
});

beforeEach(() => {
  mockLocale = "en";
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  });
});

describe("StoreLocationStrip", () => {
  it("renders short location and free pickup text, and opens store details on click", () => {
    render(
      <StoreLocationStrip
        storeName="Sridevi Collections"
        address="Govindapuram, Srikakulam, Andhra Pradesh 532218"
        pickupEnabled={true}
        whatsappNumber="+91 98765 43210"
        openingHours="9:00 AM - 9:00 PM"
      />,
    );

    const trigger = screen.getByRole("button", { name: /Govindapuram, Srikakulam/i });
    expect(trigger).toHaveTextContent("Free store pickup");

    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Sridevi Collections" });
    expect(dialog).toBeVisible();
    expect(dialog).toHaveTextContent("Govindapuram, Srikakulam, Andhra Pradesh 532218");
    expect(dialog).toHaveTextContent("Free store pickup available");
    expect(dialog).toHaveTextContent("Hours: 9:00 AM - 9:00 PM");

    const directions = screen.getByRole("link", { name: "Get directions" });
    expect(directions).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=Govindapuram%2C%20Srikakulam%2C%20Andhra%20Pradesh%20532218",
    );

    const whatsapp = screen.getByRole("link", { name: "Contact on WhatsApp" });
    expect(whatsapp).toHaveAttribute("href", "https://wa.me/919876543210");

    fireEvent.click(screen.getByRole("button", { name: "Close store location" }));
    expect(dialog).not.toHaveAttribute("open");
  });

  it("hides free pickup when disabled and omits WhatsApp button when number is missing", () => {
    render(
      <StoreLocationStrip
        storeName="Sridevi Collections"
        address="Govindapuram, Srikakulam, Andhra Pradesh 532218"
        pickupEnabled={false}
        whatsappNumber={null}
      />,
    );

    const trigger = screen.getByRole("button", { name: /Govindapuram, Srikakulam/i });
    expect(trigger).not.toHaveTextContent("Free store pickup");

    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Store pickup is currently unavailable");
    expect(screen.queryByRole("link", { name: "Contact on WhatsApp" })).toBeNull();
  });

  it("renders Telugu translations when locale is te", () => {
    mockLocale = "te";
    render(
      <StoreLocationStrip
        storeName="Sridevi Collections"
        address="Govindapuram, Srikakulam, Andhra Pradesh 532218"
        pickupEnabled={true}
        whatsappNumber="+91 98765 43210"
      />,
    );

    const trigger = screen.getByRole("button", { name: /గోవిందాపురం, శ్రీకాకుళం/i });
    expect(trigger).toHaveTextContent("ఉచిత స్టోర్ పికప్");

    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("గోవిందాపురం, శ్రీకాకుళం, ఆంధ్రప్రదేశ్ 532218");
    expect(screen.getByRole("link", { name: "దారి తెలుసుకోండి" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "వాట్సాప్‌లో సంప్రదించండి" })).toBeInTheDocument();
  });
});
