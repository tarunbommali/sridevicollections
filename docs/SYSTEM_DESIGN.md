# System design
Next.js App Router modular monolith, TypeScript, React, Tailwind, shadcn/ui, Supabase PostgreSQL/Auth/RLS, Cloudinary, Zod, React Hook Form, Vitest, Playwright, GitHub and Vercel.
```mermaid
flowchart TD
 UI[Guest and admin UI] --> API[Server components and route handlers]
 API --> S[Application services]
 S --> B[Business logic]
 B --> R[Repositories and atomic RPC]
 R --> DB[Supabase]
 S --> C[Cloudinary]
 UI --> W[WhatsApp click-to-chat]
```
Server components call services directly, not internal HTTP. Browser cart stores variant IDs, quantities and coupon only. Server recalculates checkout, validates combined component demand, and returns message without writing an order. Stock RPC locks affected rows in deterministic order, records immutable history and enforces idempotency. Public projections exclude private fields. Cache stable categories only; stock and checkout fresh. Direct signed image uploads avoid proxying files through serverless functions. Separate development and production resources.

## Status and contract
Planning specification, not implemented software. User-approved business scope takes precedence. Technical defaults in this consolidated edition are proposals: 20 products/page, 50 cart lines, 500 import rows, React Context + useReducer, ExcelJS + PapaParse, versioned /api/v1 routes, Supabase publishable key. Confirm these before coding. Never invent inventory, prices, contact details or delivery fees.
