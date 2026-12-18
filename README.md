# StockFlow

StockFlow is a warehouse-to-warehouse inventory transfer manager. It tracks on-hand, reserved, and available stock; enforces a transfer lifecycle; and records resulting inventory movements.

## What is included

- Warehouse creation, listing, editing, stock views, and guarded deletion.
- Product catalog with unique SKUs and configurable reorder levels.
- Stock adjustments with reserved-stock checks and a movement ledger.
- Transfer requests, filtered/paginated history, details, status timeline, and CSV export.
- Atomic approval, cancellation, dispatch, and completion behavior.
- Responsive overview, inventory, and transfer screens with dark mode.
- Next.js App Router, strict TypeScript, PostgreSQL/Supabase, Prisma, Zod, and Vitest.

## Architecture

- `src/app`: responsive pages and route handlers under `src/app/api`.
- `src/components`: shared navigation and interface components.
- `src/server`: inventory and transfer business logic; routes remain thin.
- `src/lib`: Prisma singleton, validation schemas, API errors, and shared client helpers.
- `prisma`: data model, PostgreSQL migration, and seed script.
- `tests`: pure lifecycle/validation tests and opt-in PostgreSQL transaction tests.

The lifecycle is `PENDING → APPROVED → IN_TRANSIT → COMPLETED`, with `REJECTED` and `CANCELLED` as final states. Approving reserves stock; dispatch does not change quantity; completion decrements source quantity and reservation and increments the destination inside one transaction. Cancelling an approved request releases its reservation.

Availability is always `quantity - reserved`. Database constraints prevent negative quantity, negative reservation, reservation above quantity, nonpositive transfer item quantities, and identical source/destination warehouses. Conditional SQL updates enforce availability again at approval, so competing approvals cannot reserve the same final units.

## Requirements

- Node.js `22.13+` is recommended for the generated Next.js/ESLint toolchain.
- npm.
- A Supabase PostgreSQL project (or another PostgreSQL database for local development).

## Local setup

1. Copy the environment template and replace every placeholder with your own Supabase connection values:

   ```powershell
   cd to-repo
   Copy-Item .env.example .env
   ```

   In Supabase Dashboard → **Connect**, copy the **Transaction pooler** URL (port `6543`) into `DATABASE_URL`; use the **Session pooler** URL (port `5432`) for `DIRECT_URL` so migrations work from IPv4-only environments. Keep the Supabase-provided host and username exactly as shown. For `DATABASE_URL`, retain `pgbouncer=true` and add `sslmode=require&uselibpqcompat=true` to the query string if they are missing. This makes the pg driver encrypt connections but not validate the server certificate; for certificate verification, use Supabase's downloaded root certificate with `sslmode=verify-full` instead. Do not commit `.env`.

2. Install dependencies:

   ```powershell
   npm install
   ```

3. Generate Prisma Client, apply the migration, and add demo data:

   ```powershell
   npm run db:generate
   npm run db:deploy
   npm run db:seed
   ```

4. Start the development server:

   ```powershell
   npm run dev
   ```

   Open `http://localhost:3000`.

The seed creates North and South hubs, three products, sample inventory, and one pending transfer. It is safe to run again.

## Sample usage flow

1. Open **Warehouses** and **Products** to review the seeded records.
2. Create a transfer from North Hub to South Hub for 30 cables (the seeded North Hub has 100).
3. Approve the request. The source total remains 100, but its available quantity becomes 70 because 30 is reserved.
4. Mark the transfer in transit, then complete it.
5. Verify the source is now 70, the destination is 42 (12 seeded plus 30 received), and both stock changes appear in the movement ledger.
6. Try to request more than the available amount; the server rejects the request. Approve then cancel another request to confirm the reservation is released without moving stock.
7. Filter the transfer history and download the filtered CSV.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start local development |
| `npm run build` | Generate Prisma Client and build the app |
| `npm run start` | Run the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run strict TypeScript checks |
| `npm test` | Run unit tests and PostgreSQL integration tests when `TEST_DATABASE_URL` is configured |
| `npm run db:deploy` | Apply committed migrations |
| `npm run db:seed` | Seed sample records |
| `npm run db:studio` | Open Prisma Studio |

### PostgreSQL integration tests

The database-backed tests are skipped unless `TEST_DATABASE_URL` is set. Point it at a **separate disposable test database or isolated schema**, never the production database. The test setup disables these tests with a warning if this URL resolves to the same Supabase project/schema as `DATABASE_URL` or `DIRECT_URL`. Apply migrations to the test database before running:

```powershell
$env:TEST_DATABASE_URL = "postgresql://...separate-test-database..."
$env:DIRECT_URL = $env:TEST_DATABASE_URL
npm run db:deploy
Remove-Item Env:DIRECT_URL
npm test
```

The integration suite checks exactly-once completion, competing approvals for the last units, transaction rollback for multi-item approval, insufficient stock, cancellation release, and reserved-stock enforcement. Unit tests cover the transition table, request validation, stock availability, and reference formatting.

## API summary

- `GET/POST /api/warehouses`; `GET/PATCH/DELETE /api/warehouses/:id`
- `GET/POST /api/products`
- `GET/PUT /api/stock`
- `GET /api/dashboard`
- `GET/POST /api/transfers`; `GET /api/transfers/:id`
- `POST /api/transfers/:id/status`
- `GET /api/transfers/export` (CSV add-on)
- `GET /api/movements` (movement ledger add-on)

Successful responses use `{ "data": ... }`; list responses also include `meta`. Errors use `{ "error": { "code", "message", "details" } }`. Inputs are validated server-side. List page size defaults to 20 and is capped at 100.

## Deployment

1. Create a GitHub repository and push this project.
2. Create a Vercel project from the repository.
3. Add `DATABASE_URL` and `DIRECT_URL` to Vercel's environment variables for the required deployment environments.
4. The included `vercel.json` runs `prisma generate`, `prisma migrate deploy`, and `next build`.
5. Open the deployed URL in a private browser window and run the sample flow above.

This project uses a server-side Prisma connection and does not use Supabase's browser Data API. Disable the Supabase Data API for this project, or enable and verify Row Level Security on every exposed table. Do not expose database URLs or a service-role key to browser code.

The assignment's core scope does not include sign-in or roles. The app is currently an internal operations prototype and should be placed behind appropriate access controls before handling real inventory. Supabase free-tier projects can pause after inactivity; verify availability before review.

## Add-ons included

- **Stock movement ledger:** manual adjustments and completed transfer in/out entries are created transactionally.
- **Low-stock alerts:** product reorder levels are configurable and low available stock appears on the dashboard.
- **Filtered CSV export:** exports current transfer filters, with spreadsheet formula-leading values escaped.
- **Dark mode and charts:** theme preference persists locally; dashboard transfer counts include a compact pipeline chart.

## Assumptions and limitations

- One application-level operator role is shown; authentication/authorization is not implemented.
- Reference numbers are sequential database numbers rendered as `TRF-0001`.
- The movement and dashboard views cap their visible results; transfer history is paginated.
- CSV export is capped at 5,000 matching transfers; narrow filters for larger histories.
- Database transaction tests require a separately provisioned PostgreSQL test database.
