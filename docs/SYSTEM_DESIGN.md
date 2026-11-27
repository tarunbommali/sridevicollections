# System design

Next.js App Router serves the public storefront, private admin and versioned API in one application. Feature modules own validation, UI and application services. Server components call services directly. Browser interactions that need current data use route handlers.

```mermaid
flowchart TD
  UI[Storefront and admin UI] --> APP[Server components and API routes]
  APP --> S[Feature services and pricing engine]
  S --> DB[Supabase PostgreSQL and Auth]
  UI -->|Signed direct upload| C[Cloudinary]
  S -->|Verify and register assets| C
  UI -->|Customer opens and sends draft| W[WhatsApp]
```

## Storefront data and caching

- Next.js Cache Components cache public categories and store metadata. The current cache profile uses 30 seconds stale, 60 seconds revalidation and 300 seconds expiry. Admin category and store settings mutations invalidate the corresponding tags. Request-time catalogue, product details, offers and checkout rules use current data.
- Shop streams results behind a layout-matched placeholder. Product details stream optional recommendations after the core page. The homepage reads categories and store details in parallel and looks up product-image fallbacks when needed.
- Search suggestions are debounced and superseded requests are cancelled. Cards request responsive Cloudinary renditions, lazy-load offscreen images and load alternate photos on mouse hover. Announcement polling skips hidden tabs.
- Cart and checkout can reuse a successful issue-free validation preview for identical inputs for up to 10 seconds in the same browser runtime. Preparing the WhatsApp draft always runs server validation again.

## State and order lifecycle

React Context and a reducer manage the cart. Local storage holds variant IDs, optional product IDs, quantities, coupon and applied confirmation IDs for safe retries. Browser-local order snapshots track pending, sent or cancelled attempts. Pending drafts are kept in the tab’s session storage so the customer can reopen or copy the message after refresh. The server returns an encoded click-to-chat request. The customer sends it and the store confirms it separately.

## Data and media boundaries

Supabase Auth verifies the signed-in user and an active admin profile. RLS and public projections separate private fields from guest reads. Manual stock changes and combo deductions use atomic operations with history and idempotency. Uploads go directly to Cloudinary using short-lived signed sessions. The server verifies the asset before attaching its metadata. Use separate development and production resources.

Related references include the [API contract](API_DESIGN.md), [database design](DATABASE_DESIGN.md), [image flow](IMAGE_MANAGEMENT.md) and [security guide](SECURITY.md).
