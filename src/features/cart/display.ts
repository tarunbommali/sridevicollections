export function formatRupees(amount: number) {
  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function hasMeaningfulVariant(name: string) {
  const label = name.trim();
  return label !== "" && label.toLowerCase() !== "default";
}
