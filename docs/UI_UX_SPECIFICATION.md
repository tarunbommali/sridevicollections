# UI/UX specification

The 60–30–10 palette uses Warm Ivory `#FCF8F4` for page backgrounds, Soft Blush `#F3E5E2` for the hero, promotions, footer, and selected states, and Deep Maroon `#99144D` for primary actions, active navigation, and prices. The navbar, product cards, and mobile bottom navigation use white `#FFFFFF` surfaces.

The global theme defines `#241C20` for primary text, `#66565C` for secondary text, `#E8D8D3` for borders, and `#7D103E` for primary-action hover. Decorative gold is `#B88A44`. Success and error use `#16794A` and `#B42318`. Use the semantic Tailwind tokens from `src/app/globals.css` across storefront and admin components.

Storefront typography scales with the viewport using shared CSS sizes with readable minimums and bounded desktop maximums.

The storefront navbar, page content, announcement and footer share a centered 1280 px container. Horizontal padding is 16 px below 1024 px and 24 px from 1024 px up. The navbar uses 12 px padding at widths up to 409 px.

Shop shows two product columns below 640 px, three from 640 px, and four from 1280 px. At 1024 px and up, the Shop grid gives a 250 px column to the sticky sidebar, with a 24 px gap before the results column. The Shop content uses the same container as the navbar. Desktop cards cap at 250 px. Product cards use square image frames and preserve the full photo. On desktop, selling price and MRP share a row when space permits, with a 44 px Add to Cart control beside them.

The breadcrumb supplies the visible Shop title, and a screen-reader heading identifies the page. Desktop filters apply immediately. The Filters header and Clear all stay visible while the options area scrolls independently by wheel, trackpad or keyboard with its scrollbar hidden. Below 1024 px, one Filters button beside the product count opens an 88dvh bottom sheet with a fixed header and footer. The left column takes 34% of the sheet and lists Sort, Category, Price, Availability and Discount. The right column scrolls independently and shows one group at a time. Each opening starts on Sort. A maroon bar marks the open section, a dot marks a group with a draft selection, and the footer shows the number of selected groups. The count excludes default Featured sorting. Mobile selections stay in a draft until Apply filters. Clear all resets the draft, and closing, swiping the handle, tapping the backdrop, pressing Escape or using Back discards it. Applying filters resets pagination and preserves search and collection view in the URL.

Price choices use inclusive whole-rupee bounds of ₹0–₹99, ₹100–₹249, ₹250–₹499, and ₹500 and above. Shop shows the matching product count after Apply filters.

From 1024 px, product details use an approximately 45/55 split with a 40–48 px gap. Photos fill the width of the white gallery column, capped at 520 px, and stack with dividers. The details column shows a 28–32 px title, a 26–28 px selling price, a struck-through reference price, and savings when applicable. Quantity and the cart action sit together at 48 px high. Add to Cart becomes an outlined Go to Cart link when the selected variant is in the cart. The selector then edits the saved quantity up to available stock. Decreasing to zero removes that variant and restores the default quantity of one.

The mobile header shows the emblem and 155 px wordmark together. The emblem uses `public/main-logo-mobile.png` in a 36 × 44 px box, 8 px from the wordmark. The navbar fits in one 64 px row from 363 px up. Below 363 px, Search, Share and the language switcher move to a second row. Touch targets remain at least 44 × 44 px. Search and Share use 22 px icons. The language control shows a 20 px icon and adds its 13 px label from 410 px up.

The mobile homepage hero uses a 30 px heading at 1.15 line height and 14 px description at 1.5 line height. Section headings use 20 px semibold type, and category and product-card names use 14 px medium type. Product-card prices use 16 px semibold type. The hero button is 44 px high with a 14 px semibold label. The bottom navigation is 64 px high plus the device safe-area inset, with 22 px icons and 12 px labels.

The homepage uses one category grid with three columns below 768 px, four from 768 px, and six from 1280 px. Each tile links to the category filter and has a centered label of up to two lines. A lazy-loaded image fills the rounded square frame using centered `object-cover`. The tile uses the configured thumbnail or an available product photo. It shows a neutral placeholder when no image is available or the image fails to load.

Cart, Checkout, Shop, Categories, category results and product details use a shared non-sticky breadcrumb within the main content container. Links are at least 44 px tall, and chevrons sit close to the labels. The current step is plain text and truncates when space runs out. These pages retain their semantic headings, and product titles stay visible.

At tablet and desktop widths, the header places the logo and wordmark on the left, centers Home, Shop, and Cart, and places Search, Share, and the language switcher on the right where available.

Home, Shop, Categories and Cart use the same navbar. Search opens from its navbar icon on desktop and mobile. The dialog focuses the input, shows catalogue suggestions, and opens Shop results when submitted. Shop can reopen the dialog with the current query. The close button sits to the right of the input, and one outline surrounds the field when focused. Shop, Product Details, Cart and Checkout omit the storefront footer. The safe-area-aware bottom bar links to Home, Shop, Categories and Cart. The mobile cart action sits above that bar.

Suggestions appear directly below the field in separate Products and Collections groups after 300 ms. Rows show a thumbnail or placeholder and the matching name. Products open their detail page. Collections open the matching Shop listing. The panel shows loading, empty and error states and offers View all results for the current query.

Shop, Product Details and Cart use layout-matched shimmer placeholders while loading. The placeholders stay static when reduced motion is enabled.

The cart uses a placeholder on initial load. Quantity changes and removals update item amounts, subtotal and savings immediately using the last verified unit prices and applicable coupon terms. The server checks the latest cart in the background after a short debounce. Product cards show a green checked cart icon for the selected variant when it is in the cart. The icon can add one more unit while stock allows.

The mobile bottom navigation persists across storefront routes. Home shows its hero during navigation and keeps category links available while fallback product photos load. Versioned Cloudinary category photos use responsive widths.

Shop streams its catalogue behind a loading placeholder. Catalogue cards request size-appropriate public Cloudinary images. Offscreen card images load lazily, and alternate images load on mouse hover. The storefront pauses announcement polling while the tab is hidden. Cart and Checkout can share a recent validation preview for matching inputs. Preparing a WhatsApp order checks prices, stock, and delivery on the server.

Cart is where shoppers review item prices, adjust quantities, remove items, and apply or remove coupons. The server supplies the known quantity limit for each line. Applying a coupon and proceeding to checkout show a spinner in the respective button while validation is pending. Stock or coupon issues and price changes appear above the cart. Proceed to Checkout waits for a fresh validation. On mobile, the purchase panel sits above bottom navigation and shows the current subtotal, the amount before savings when applicable, and the savings message. View price details jumps to the complete breakdown, and the panel reserves enough space to keep it reachable. On desktop, checkout sits inside the price details card. An empty cart offers a link to browse the catalogue.

Checkout shows pickup and delivery options, contact details, optional order notes, and a read-only summary. Pickup-only stores show one compact information row. The summary lists products, quantities, applicable discounts, pickup or delivery charges, and the total. Edit cart and the Cart breadcrumb return shoppers to the editable cart. On desktop, contact details sit beside the summary and the green Order on WhatsApp button follows it. On mobile, the button is pinned directly above the bottom navigation. Cart and Checkout reserve space for the pinned buttons, and the bottom navigation keeps Cart selected. Checkout uses the header language selection for the WhatsApp draft.

The checkout form preserves entered contact and fulfillment details in the current browser tab. Confirming that the WhatsApp message was sent clears those saved details. Required fields show inline errors and focus the first invalid input when the customer attempts to order.

Unexpected page errors offer a retry without showing technical details. Missing pages link home, and unavailable products link to the shop. A connection banner appears while the browser is offline. Cart and checkout validation failures offer a retry and preserve the cart and entered details. If WhatsApp does not open, customers can reopen it or copy the prepared order message.

The WhatsApp confirmation shows the order reference, item count, and subtotal. Closing it leaves the attempt pending and a refresh restores the prompt. The browser keeps product snapshots and statuses in `slc_orders_v1`. The full WhatsApp draft is held in the current tab’s session storage while confirmation is pending, so the reopen and copy actions can survive a refresh in that tab.

The header uses `public/sridevi-wordmark.svg` for the two-line Georgia wordmark in `#98134A`. Its maximum width is 155 px, and it keeps its original aspect ratio beside the logo icon. The logo icon uses a content-versioned image URL, and the browser favicon uses a 64 px copy of the same emblem. The home link’s accessible name includes the full brand and location. The footer contains Visit our store, Help, Store information, and a short brand line. The Visit our store card shows the configured address, a Get directions button with a white navigation arrow, and a WhatsApp button with the WhatsApp logo. On mobile, Get directions opens Google Maps. Desktop also displays a lazy-loaded map.

The homepage hero uses the serif headline **Gifts for Every Occasion** in English and Telugu. On phones, a compact two-column banner places shorter copy and **Shop now** to the left of a tightly cropped transparent WebP. Desktop retains the original illustration, supporting text, and **Browse Shop** link within the centered 1,050 px container.

For the physical shop signboard, put **Sridevi Collections** on the first line and **Gifts & Everyday Essentials.** below it.

The interface uses Inter and Noto Sans Telugu with Bodoni Moda for display type. Controls have accessible labels and visible keyboard focus. Primary mobile controls use 44 px touch targets.

Mobile catalogue cards use square, uncropped photos, a two-line product title, and a 44px cart button beside the price. A valid discount adds a single image badge and a crossed-out reference price. Stock labels remain visible for low and sold-out items. The result count shows the total matching products.

Below 1024 px, the product title scales between 22 and 28 px. The gallery fills the content width after the breadcrumb. Product images have no inner padding and fit without cropping in a square frame that stays within the screen height. Galleries with multiple photos support swiping and arrow keys. Dots below the image track the active photo, with the position announced to screen readers.

The share button sits beside the product title. The pricing row places the discount beside the reference and current prices. Thin dividers separate purchase controls, description, comparisons, and pickup information. Stock quantities appear only when the selected variant is available and at or below its low-stock threshold.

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
| Categories | /admin/categories | Create categories, edit names, display order and descriptions, preview and upload thumbnails, clear configured thumbnails, and toggle visibility. Thumbnails fill their square frames with centered cover fit. |
| Offers | /admin/offers | Product offers, searchable coupon management, website sharing settings and searchable announcement management |
| Branding | /admin/branding | Brand assets, promotion designs, product image prompts and category thumbnail prompts |
| Settings | /admin/settings | Ordering, delivery zones, WhatsApp, private QR and saved Google Sheet URL |

The storefront displays the latest active announcement above the navbar. Campaigns can include Telugu copy, a coupon, a countdown to their end time, and a store link. Dismissals are scoped to the campaign. Admin scheduling fields use IST.

The navbar places website sharing between Search and the language switcher. The manual WhatsApp sent confirmation also offers Share with friends. Both entry points use the selected storefront language and offer native sharing where supported, with WhatsApp and copy options as fallback. In Offers → Coupons, admins can select one active public coupon and add optional English and Telugu campaign lines.

Inventory adjustments use whole selling units. **Adjust stock** opens in **Correct stock** mode with the current quantity filled in. **Set opening stock** starts with a blank quantity for an uncounted variant. The correction checks the displayed quantity before saving. Combo availability is derived from its components, and combo sales deduct component stock.
Admin uses Dashboard, Products, Inventory and More on mobile and a sidebar on desktop. Performance targets for release review are LCP 2.5 s, INP 200 ms and CLS 0.1.

The desktop admin sidebar stays visible while the page scrolls. Product status and import save errors appear in a dismissible toast. The import panel accepts one CSV or XLSX file via the picker or drop area and can fetch the Google Sheet saved in Settings. The selected-file card shows its size and validation status and offers remove and replace actions. File-level validation errors appear below the upload area, and row-level errors stay with their spreadsheet rows. Saving requires explicit confirmation after a successful preview.

In the JSON tab, **Copy AI prompt** includes the category names loaded by the Products page. If no existing category fits a product, the prompt asks the assistant to suggest a category and wait for the owner to create it in the admin portal or choose an existing category. Once the products, prices and categories are confirmed, the prompt requests one `json` code block. Use the code block’s **Copy** button, paste the array into the JSON tab, then validate and preview it before confirming the import.
