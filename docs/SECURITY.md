# Security

## Application controls

- Admin pages and APIs verify the Supabase user on the server and check active membership in `admin_profiles`. Guests are redirected from protected pages or receive an API 401. Authenticated users without an active admin profile receive an API 403.
- Database grants, RLS and public projections restrict private data. Guest projections exclude purchase costs and payment QR fields. Stock adjustments and imports use atomic operations and record history. Protect production credentials and keep privileged keys out of public environment variables.
- Routes validate data with Zod. Checkout recalculates prices, coupons, stock, expiry, combo demand and delivery. Session-backed admin and checkout responses use no-store controls. The cart-validation and checkout throttles are per application instance.
- The application sets CSP, HSTS, nosniff, frame denial and a camera-only allowance among camera, microphone and geolocation. The configured CSP allows inline scripts and styles and allows script evaluation. Evaluate policy tightening separately with browser regression checks.
- Images use signed upload sessions and server-side asset verification. SVG is excluded from admin uploads. The private QR uses authenticated Cloudinary delivery. Spreadsheet parsing rejects formula cells or formula-prefixed input, and exports neutralize formula injection.
- The saved Google Sheet URL is admin-only settings data. The server reads an HTTPS Google Sheets CSV export, restricts redirect hosts, and validates the downloaded data through the spreadsheet preview flow. Use a sheet without confidential data when granting link-viewer access.
- The checkout message is prepared for the user to send on WhatsApp. The app stores local attempt snapshots. Contact and fulfillment fields and the pending message use the current tab’s session storage. Confirming that the message was sent clears the saved fields. Keep customer details, messages, click-to-chat URLs and secrets out of logs and screenshots.
- Website shares are generated from storefront translations and the public promotion projection. The post-confirmation action supplies only the message type. The public projection exposes the selected coupon and optional promotional copy while eligible, with no direct guest access to the sharing settings columns.

## Deployment checks

Disable public signup in the target Supabase project and provision admin profiles manually. Verify RLS and restricted projections against a disposable database using actual guest, inactive and active admin roles. Confirm target cookie behavior, cross-origin protections, backup recovery and credential handling before release. If using a cleanup scheduler, verify it can access cleanup jobs through its configured database authorization as well as the bearer check.

## Recovery

Pause ordering when fulfillment or data integrity is at risk. Revoke affected access, rotate credentials, review audit history, and verify recovery before resuming. Test restores outside production and reconcile stock before restoring live data. Use the [deployment runbook](DEPLOYMENT.md) and [release test gates](TEST_CASES.md).
