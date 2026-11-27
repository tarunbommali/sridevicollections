# Security
Threats: unauthorized admin, exposed purchase costs/QR, manipulated price/stock, malicious uploads/spreadsheets, credential leakage, cross-origin mutations, abuse.
## Controls
Supabase email/password, public signup disabled, manually provision active profiles, verify active admin on each operation. Strong passwords and MFA recommended. RLS and least-privilege grants; safe public projections. Atomic stock RPC, immutable history and audit, idempotency. Zod validation; parameterized SQL; escape text; no arbitrary URL fetching. CSRF origin/token checks; secure session cookies; no-store admin/checkout. CSP report-only then enforce, HSTS, nosniff, frame deny, camera allowed, mic/geolocation denied.
Signed upload sessions, verify assets, reject SVG; QR authenticated delivery. Audit QR/WhatsApp changes, recommend recent authentication. No customer data persisted or logged; redact WhatsApp URLs. Reject spreadsheet formulas/macros; neutralize export formula injection. Proposed limits: 10MB/500 rows, 50 cart lines, quantity 999; shared rate limiter (provider TBD). Never expose secrets in browser bundles.
## Recovery
Disable ordering on critical incident; revoke access, rotate secrets, review audit, restore and verify. Proposed RPO 24h/RTO 4h; test backups. Security acceptance: guest admin/API denied, non-admin and inactive denied, private fields hidden, price/coupon tampering rejected, concurrent stock safe, duplicate operations idempotent, QR protected, malicious files rejected, no PII logs, ordering toggle enforced.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
