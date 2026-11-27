import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CartSkeleton } from "@/features/cart/components/cart-skeleton";
import { ShopSkeleton } from "@/features/storefront/components/shop-skeleton";

describe("storefront loading placeholders", () => {
  it.each([
    [ShopSkeleton, "Loading shop"],
    [CartSkeleton, "Loading cart"],
  ] as const)("announces loading without exposing decorative blocks", (Skeleton, label) => {
    const { container } = render(<Skeleton />);
    expect(screen.getByRole("status")).toHaveTextContent(label);
    const blocks = Array.from(container.querySelectorAll(".storefront-shimmer"));
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks.every((block) => block.getAttribute("aria-hidden") === "true")).toBe(true);
  });
});
