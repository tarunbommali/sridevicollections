# UI/UX specification

The 60–30–10 palette uses Warm Ivory `#FCF8F4` for page backgrounds, Soft Blush `#F3E5E2` for the hero, promotions, footer, and selected states, and Deep Maroon `#99144D` for primary actions, active navigation, and prices. The navbar, product cards, and mobile bottom navigation use white `#FFFFFF` surfaces.

The global theme defines `#241C20` for primary text, `#66565C` for secondary text, `#E8D8D3` for borders, and `#7D103E` for primary-action hover. Decorative gold is `#B88A44`. Success and error use `#16794A` and `#B42318`. Use the semantic Tailwind tokens from `src/app/globals.css` across storefront and admin components.

Storefront typography scales with the viewport using shared CSS sizes with readable minimums and bounded desktop maximums.

The storefront navbar, page content, announcement and footer share a centered 1280 px container. Horizontal padding is 16 px below 1024 px and 24 px from 1024 px up.

Shop shows two product columns below 640 px, three from 640 px, and four from 1280 px. The filter sidebar starts at 1024 px with a 220 px width and 24 px gap. At 1280 px it uses 240 px and a 32 px gap. Smaller screens use expandable filters. Empty product columns keep their width, and populated desktop cards cap at 250 px. Product cards use square image frames and preserve the full photo. On desktop, selling price and MRP share a row when space permits, with a 44 px Add to Cart control beside them.

From 1024 px, product details use an approximately 45/55 split with a 40–48 px gap. The gallery uses white square frames capped at 520 px. The details column shows a 28–32 px title, a 26–28 px selling price, a struck-through reference price, and savings when applicable. Quantity and Add to Cart sit together at 48 px high. On smaller screens, the existing stacked details and swipeable gallery remain in place.

The mobile header row is 64 px with 16 px horizontal padding and touch targets at least 44 px in each dimension. The mobile logo uses `public/main-logo-mobile.png`, cropped from `public/main-logo.png`, in a 36 × 44 px box. The icon and wordmark are 8 px apart. The SVG wordmark scales down when space is tight. Search uses a 22 px icon. The language control uses a 20 px icon and a 13 px label.

The mobile homepage hero uses a 30 px heading at 1.15 line height and 14 px description at 1.5 line height. Section headings use 20 px semibold type, and category and product-card names use 14 px medium type. Product-card prices use 16 px semibold type. The hero button is 44 px high with a 14 px semibold label. The bottom navigation is 64 px high plus the device safe-area inset, with 22 px icons and 12 px labels.

The homepage uses one category grid with three columns below 768 px, four from 768 px, and six from 1280 px. Each tile links to the category filter and has a centered label of up to two lines. A lazy-loaded Next Image fills the rounded square frame using centered `object-cover`. The storefront requests the original image URL and displays a placeholder on the same neutral background when an image is missing or unavailable.

Cart, Checkout, Shop, Categories, category results and product details use a shared non-sticky breadcrumb within the main content container. Links are at least 44 px tall, and chevrons sit close to the labels. The current step is plain text and truncates when space runs out. These pages retain their semantic headings, and product titles stay visible.

At tablet and desktop widths, the header places the logo and wordmark on the left, centers Home, Shop, and Cart, and places search and the language switcher on the right.

Shop, Product Details, Cart and Checkout omit the storefront footer. The mobile header places the logo and wordmark on the left and groups expandable catalogue search with the compact language switcher on the right. The search overlay places its close button to the right of the input. When the search input has focus, one outline surrounds the entire field. The standard mobile shop gives search a full-width row. Search suggestions come from the product catalogue. The safe-area-aware bottom bar links to Home, Shop, Categories and Cart. The mobile cart action sits above that bar and uses the same horizontal padding as the navbar.

Shop, Product Details and Cart use layout-matched shimmer placeholders while loading. The placeholders stay static when reduced motion is enabled.

The cart uses a placeholder on initial load. Quantity changes update the count immediately and keep the product rows, controls and checkout link visible. The last checked totals stay in place with a short status while the server recalculates them. Shop cards retain the cart icon after adding a unit.

Shop streams its catalogue behind a loading placeholder. Catalogue cards request size-appropriate public Cloudinary images. Offscreen card images load lazily, and alternate images load on mouse hover. The storefront pauses announcement polling while the tab is hidden. Cart and Checkout can share a recent validation preview for matching inputs. Preparing a WhatsApp order checks prices, stock, and delivery on the server.

Cart is where shoppers review item prices, adjust quantities, remove items, and apply or remove coupons. The server supplies the known quantity limit for each line. The price details show the subtotal and savings. On mobile, Proceed to Checkout is pinned directly above the bottom navigation. An empty cart offers a link to browse the catalogue.

Checkout shows pickup and delivery options, contact details, optional order notes, and a read-only summary. Pickup-only stores show one compact information row. The summary lists products, quantities, applicable discounts, pickup or delivery charges, and the total. Edit cart and the Cart breadcrumb return shoppers to the editable cart. On desktop, contact details sit beside the summary and the green Order on WhatsApp button follows it. On mobile, the button is pinned directly above the bottom navigation. Cart and Checkout reserve space for the pinned buttons, and the bottom navigation keeps Cart selected. Checkout uses the header language selection for the WhatsApp draft.

The checkout form preserves entered contact and fulfillment details in the current browser tab. Confirming that the WhatsApp message was sent clears those saved details. Required fields show inline errors and focus the first invalid input when the customer attempts to order.

Unexpected page errors offer a retry without showing technical details. Missing pages link home, and unavailable products link to the shop. A connection banner appears while the browser is offline. Cart and checkout validation failures offer a retry and preserve the cart and entered details. If WhatsApp does not open, customers can reopen it or copy the prepared order message.

The WhatsApp confirmation shows the order reference, item count, and subtotal. Closing it leaves the attempt pending and a refresh restores the prompt. The browser keeps product snapshots and statuses in `slc_orders_v1`. The full WhatsApp draft is held in the current tab’s session storage while confirmation is pending, so the reopen and copy actions can survive a refresh in that tab.

The header uses `public/sridevi-wordmark.svg` for the two-line Georgia wordmark in `#98134A`. Its maximum width is 155 px, and it keeps its original aspect ratio beside the logo icon. The logo icon uses a content-versioned image URL, and `public/main-logo.png` also serves as the browser favicon. The home link’s accessible name includes the full brand and location. The footer contains Visit our store, Help, Store information, and a short brand line. The Visit our store card shows the configured address, a Get directions button with the Google Maps pin on a transparent background, and a WhatsApp button with the WhatsApp logo. On mobile, Get directions opens Google Maps. Desktop also displays a lazy-loaded map.

The homepage hero uses the serif headline **Gifts for Every Occasion** in English and Telugu. On phones, a compact two-column banner places shorter copy and **Shop now** to the left of a tightly cropped transparent WebP. Desktop retains the original illustration, supporting text, and **Browse Shop** link within the centered 1,050 px container.

For the physical shop signboard, put **Sridevi Collections** on the first line and **Gifts & Everyday Essentials.** below it.

The interface uses Inter and Noto Sans Telugu with Bodoni Moda for display type. Controls have accessible labels and visible keyboard focus. Primary mobile controls use 44 px touch targets.

Mobile catalogue cards use square, uncropped photos, a two-line product title, and a 44px cart button beside the price. A valid discount adds a single image badge and a crossed-out reference price. Stock labels remain visible for low and sold-out items. The result count shows the total matching products.

On mobile, product details show the gallery after the breadcrumb and before the product information and purchase controls. Photos fit without cropping in a square frame that gets shorter on low-height screens. Galleries with multiple photos support swiping and show the current photo number. Descriptions are included when supplied. Desktop uses a two-column layout and stacked gallery.

The product gallery shows the discount percentage in the upper-left corner and the share button in the upper-right. The pricing row retains the current and reference prices. Stock quantities appear only when the selected variant is available and at or below its low-stock threshold.

When other products are available, the bottom of the product page shows up to six recommendations in a horizontal, swipeable row. Products from the same category come first, with in-stock items before sold-out items. When there are no other products in the category, the row uses in-stock featured products or other in-stock products. The product being viewed is excluded.

## Screen reference

| Screen | Route | Layout and actions |
|---|---|---|
| Catalogue | /, /shop | Header, search, categories, filters, offers, and product cards with variant choice and one unit per Add to Cart tap. Quantity can be adjusted in Cart. Sold-out products appear last. |
| Details | /products/[slug] | Gallery, variant, price, stock, comparison, quantity, share/add |
| Cart | /cart | Product names and thumbnails link to their detail pages. The cart shows original and selling prices, offers, savings, quantity controls, coupon, subtotal and checkout. The cart badge counts distinct products and clears when the cart is empty. |
| Store information | /about, /privacy, /terms, /delivery-returns | Navbar-aligned articles with a desktop “On this page” sidebar, shared section links across English and Telugu, and a single column on smaller screens. Policy drafts are marked for owner review. |
| Checkout | /checkout | Pickup or delivery, contact details, read-only items and price summary, Edit cart, WhatsApp, and browser-local send confirmation |
| Login | /admin/login | Email/password with password visibility toggle |
| Dashboard | /admin | Stock, revenue, valuation, recent changes |
| Products | /admin/products | Search by product name, product SKU, or variant SKU, category and status filters, bulk actions, CSV/Excel export, Excel template, drag-and-drop import with row preview and confirmation |
| Add/edit | /admin/products/new or /admin/products/[id]/edit | Images, basic fields, add/edit/remove variants, separate MRP and selling price, offers, comparisons, live product status |
| Inventory | /admin/inventory | Searchable stock table, category and status filters, 25 variants per page, row-level adjustment and history dialogs |
| Categories | /admin/categories | Create categories, edit names, display order and descriptions, preview and upload thumbnails, restore defaults, and toggle visibility. Thumbnails fill their square frames with centered cover fit. |
| Offers | /admin/offers | Product offers, searchable coupon management, and searchable announcement management |
| Settings | /admin/settings | Ordering, delivery zones, WhatsApp, private QR |

The storefront displays the latest active announcement above the navbar. Campaigns can include Telugu copy, a coupon, a countdown to their end time, and a store link. Dismissals are scoped to the campaign. Admin scheduling fields use IST.

The navbar places website sharing before the language switcher. Narrow screens show the full wordmark with compact controls. The manual WhatsApp sent confirmation also offers Share with friends. Both entry points use the selected storefront language and offer native sharing where supported, with WhatsApp and copy options as fallback. In Offers → Coupons, admins can select one active public coupon and add optional English and Telugu campaign lines.

Inventory adjustments use whole selling units. **Adjust stock** opens in **Correct stock** mode with the current quantity filled in. **Set opening stock** starts with a blank quantity for an uncounted variant. The correction checks the displayed quantity before saving. Combo availability is derived from its components, and combo sales deduct component stock.
Admin uses Dashboard, Products, Inventory and More on mobile and a sidebar on desktop. Performance targets for release review are LCP 2.5 s, INP 200 ms and CLS 0.1.

The desktop admin sidebar stays visible while the page scrolls. Product status and import save errors appear in a dismissible toast. The import panel accepts one CSV or XLSX file via the picker or drop area. The selected-file card shows its size and validation status and offers remove and replace actions. File-level validation errors appear below the upload area, and row-level errors stay with their spreadsheet rows. Saving requires explicit confirmation after a successful preview.
