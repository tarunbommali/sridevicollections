# UI/UX specification

Storefront typography scales with the viewport using shared CSS sizes with readable minimums and bounded desktop maximums.

Shop and Cart omit the storefront footer. The mobile header has catalogue search and the language switcher. Home and Shop include a scrollable category strip. The safe-area-aware bottom bar links to Home, Shop, Categories and Cart. The mobile cart action sits above that bar.

Shop and Cart use layout-matched shimmer placeholders while loading. The placeholders stay static when reduced motion is enabled.

Use a two-line deep berry Bodoni Moda wordmark with **SRIDEVI** above **COLLECTIONS** in the header and footer. Use semibold weight and small optical sizes for legible strokes. Space the smaller line to match the width of the larger one. The home link’s accessible name includes the full brand and location. The footer contact section embeds a map of the configured location and groups links under Help and Store information.

The homepage hero pairs the transparent illustration with the serif headline **Gifts for Every Occasion**, the supporting text **Shop gifts, accessories, and things you use every day.**, and one **Browse Shop** link on ivory. The language switcher changes the headline between English and Telugu. Within the 384 px desktop banner, the artwork and text share a centered inner container capped at 1,050 px. The full artwork scales below the text on mobile.

For the physical shop signboard, put **Sridevi Collections** on the first line and **Gifts & Everyday Essentials.** below it.

Mobile-first, warm white #FFF9F5, rose #9D174D, WhatsApp green #15803D, Inter/Noto Sans Telugu, 44px touch targets. Light mode. Responsive two-column mobile catalogue, desktop grid. Accessible labels, focus, keyboard support, loading/empty/error states.
| Screen | Route | Layout and actions |
|---|---|---|
| Catalogue | /, /shop | Header, search, categories, filters, offers, and product cards with variant choice and one unit per Add to Cart tap. Quantity can be adjusted in Cart. Sold-out products appear last. |
| Details | /products/[slug] | Gallery, variant, price, stock, comparison, quantity, share/add |
| Cart | /cart | Thumbnails, original and selling prices, offers, savings, quantity, coupon, subtotal, checkout. The cart badge counts distinct products and clears when the cart is empty. |
| Store information | /about, /privacy, /terms, /delivery-returns | Navbar-aligned articles with a desktop “On this page” sidebar, shared section links across English and Telugu, and a single column on smaller screens. Policy drafts are marked for owner review. |
| Checkout | /checkout | Pickup/delivery, area, contact, address, total, WhatsApp |
| Login | /admin/login | Email/password, recovery |
| Dashboard | /admin | Stock, revenue, valuation, recent changes |
| Products | /admin/products | Search, category and status filters, bulk actions, CSV/Excel export, Excel template, drag-and-drop import with row preview and confirmation |
| Add/edit | /admin/products/new or /admin/products/[id]/edit | Images, basic fields, add/edit/remove variants, separate MRP and selling price, offers, comparisons, live product status |
| Inventory | /admin/inventory | Stock table, adjustments, history, expiry |
| Categories | /admin/categories | Name, order, image, active status |
| Offers | /admin/offers | Discount and coupon tabs |
| Settings | /admin/settings | Ordering, delivery zones, WhatsApp, private QR |
The desktop storefront menu has Home, Shop, and Cart. The mobile bottom menu has Home, Shop, Categories, and Cart. Admin mobile Dashboard/Products/Inventory/More; desktop sidebar. Reuse ProductCard, PriceDisplay, VariantSelector, StockIndicator, ImageUploader, DataTable, ConfirmDialog, PriceSummary and EmptyState. URL filters, debounced search, local cart. Performance targets LCP 2.5s, INP 200ms, CLS 0.1 (proposed). See ../prototypes/index.html for illustrative layouts.

The desktop admin sidebar stays visible while the page scrolls. Product status and import request errors appear in a dismissible toast. Import validation messages stay with their spreadsheet rows.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
