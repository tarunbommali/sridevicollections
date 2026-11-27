import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";

describe("Button", () => {
  it("renders with accessible label and 44px minimum touch target", () => {
    render(<Button>Browse Catalogue</Button>);
    const button = screen.getByRole("button", { name: "Browse Catalogue" });
    expect(button).toBeInTheDocument();
    expect(button.className).toContain("min-h-11");
  });
});
