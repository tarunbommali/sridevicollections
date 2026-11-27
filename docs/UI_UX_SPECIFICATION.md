# UI/UX specification

Storefront typography scales with the viewport using shared CSS sizes with readable minimums and bounded desktop maximums.

At tablet and desktop widths, the header places the logo and wordmark on the left, centers Home, Shop, and Cart, and places search and the language switcher on the right.

Shop and Cart omit the storefront footer. The mobile header places the logo and wordmark on the left and groups expandable catalogue search with the compact language switcher on the right. Shop gives search a full-width row. Search suggestions come from the product catalogue. The safe-area-aware bottom bar links to Home, Shop, Categories and Cart. The mobile cart action sits above that bar.

Shop and Cart use layout-matched shimmer placeholders while loading. The placeholders stay static when reduced motion is enabled.

Shop streams its catalogue behind a loading placeholder. Catalogue cards request size-appropriate public Cloudinary images. Offscreen card images load lazily, and alternate images load on mouse hover. The storefront pauses announcement polling while the tab is hidden. Cart and Checkout can share a recent validation preview for matching inputs. Preparing a WhatsApp order checks prices, stock, and delivery on the server.

Unexpected page errors offer a retry without showing technical details. Missing pages link home, and unavailable products link to the shop. A connection banner appears while the browser is offline. Cart and checkout validation failures offer a retry and preserve the cart and entered details. If WhatsApp does not open, customers can reopen it or copy the prepared order message.

The WhatsApp confirmation shows the order reference, item count, and subtotal. Closing it leaves the attempt pending and a refresh restores the prompt. The browser keeps product snapshots and statuses in `slc_orders_v1`. The full WhatsApp draft is held in the current tab’s session storage while confirmation is pending, so the reopen and copy actions can survive a refresh in that tab.

Use a two-line deep berry Bodoni Moda wordmark with **SRIDEVI** above **COLLECTIONS** in the header. Vertically align the wordmark with `public/main-logo.png`, which also serves as the browser favicon. Use semibold weight and small optical sizes for legible strokes. Space the smaller line to match the width of the larger one. The home link’s accessible name includes the full brand and location. The footer contains Visit our store, Help, Store information, and a short brand line. The Visit our store card shows the configured address with separate directions and WhatsApp actions. On mobile, Get directions opens Google Maps. Desktop also displays a lazy-loaded map.

The homepage hero uses the serif headline **Gifts for Every Occasion** in English and Telugu. On phones, a compact two-column banner places shorter copy and **Shop now** to the left of a tightly cropped transparent WebP. Desktop retains the original illustration, supporting text, and **Browse Shop** link within the centered 1,050 px container.

For the physical shop signboard, put **Sridevi Collections** on the first line and **Gifts & Everyday Essentials.** below it.

Mobile-first, warm white #FFF9F5, rose #9D174D, WhatsApp green #15803D, Inter/Noto Sans Telugu, 44px touch targets. Light mode. Responsive two-column mobile catalogue, desktop grid. Accessible labels, focus, keyboard support, loading/empty/error states.
| Screen | Route | Layout and actions |
|---|---|---|
| Catalogue | /, /shop | Header, search, categories, filters, offers, and product cards with variant choice and one unit per Add to Cart tap. Quantity can be adjusted in Cart. Sold-out products appear last. |
| Details | /products/[slug] | Gallery, variant, price, stock, comparison, quantity, share/add |
| Cart | /cart | Thumbnails, original and selling prices, offers, savings, quantity, coupon, subtotal, checkout. The cart badge counts distinct products and clears when the cart is empty. |
| Store information | /about, /privacy, /terms, /delivery-returns | Navbar-aligned articles with a desktop “On this page” sidebar, shared section links across English and Telugu, and a single column on smaller screens. Policy drafts are marked for owner review. |
| Checkout | /checkout | Pickup or delivery, contact details, coupon apply and remove, price breakdown and savings, WhatsApp, and browser-local send confirmation |
| Login | /admin/login | Email/password, password visibility toggle, recovery |
| Dashboard | /admin | Stock, revenue, valuation, recent changes |
| Products | /admin/products | Search by product name, product SKU, or variant SKU, category and status filters, bulk actions, CSV/Excel export, Excel template, drag-and-drop import with row preview and confirmation |
| Add/edit | /admin/products/new or /admin/products/[id]/edit | Images, basic fields, add/edit/remove variants, separate MRP and selling price, offers, comparisons, live product status |
| Inventory | /admin/inventory | Searchable stock table, category and status filters, 25 variants per page, row-level adjustment and history dialogs |
| Categories | /admin/categories | Name, order, image, active status |
| Offers | /admin/offers | Product offers, searchable coupon management, and searchable announcement management |
| Settings | /admin/settings | Ordering, delivery zones, WhatsApp, private QR |

The storefront displays the latest active announcement above the navbar. Campaigns can include Telugu copy, a coupon, a countdown to their end time, and a store link. Dismissals are scoped to the campaign. Admin scheduling fields use IST.

Inventory adjustments use whole selling units. **Adjust stock** opens in **Correct stock** mode with the current quantity filled in. **Set opening stock** starts with a blank quantity for an uncounted variant. The correction checks the displayed quantity before saving. Combo availability is derived from its components, and combo sales deduct component stock.
The desktop storefront menu has Home, Shop, and Cart. The mobile bottom menu has Home, Shop, Categories, and Cart. Admin mobile Dashboard/Products/Inventory/More; desktop sidebar. Reuse ProductCard, PriceDisplay, VariantSelector, StockIndicator, ImageUploader, DataTable, ConfirmDialog, PriceSummary and EmptyState. URL filters, debounced search, local cart. Performance targets LCP 2.5s, INP 200ms, CLS 0.1 (proposed). See ../prototypes/index.html for illustrative layouts.

The desktop admin sidebar stays visible while the page scrolls. Product status and import save errors appear in a dismissible toast. The import panel accepts one CSV or XLSX file via the picker or drop area. The selected-file card shows its size and validation status and offers remove and replace actions. File-level validation errors appear below the upload area, and row-level errors stay with their spreadsheet rows. Saving requires explicit confirmation after a successful preview.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
