export function Shimmer({ className }: { className: string }) {
  return <div aria-hidden="true" className={`storefront-shimmer bg-muted ${className}`} />;
}
