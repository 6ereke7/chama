# backend

To install dependencies:

```bash
bun install
```

Copy `.env.example` to `.env` and fill in `DATABASE_URL` and `BETTER_AUTH_SECRET`.
The server validates its required configuration at startup and reports every
missing or invalid value before accepting requests. `DATABASE_URL` must be a
PostgreSQL URL and `BETTER_AUTH_SECRET` must contain at least 32 characters.

To run (with auto-reload):

```bash
bun run dev
```

Or without watch mode:

```bash
bun run start
```

To type check:

```bash
bun run typecheck
```

Database schema/migrations:

```bash
bun run db:generate   # generate SQL migration from src/db/*.ts
bun run db:migrate    # apply committed migrations
bun run db:seed:products # seed the starter product catalogue and images
bun run db:push       # push schema to DATABASE_URL
```

The migration in `drizzle/` is the source-controlled schema history. Review
generated migrations before applying them to a database; use `db:push` only
for disposable local development databases.

Run `db:seed:products` after applying migrations to insert or update the eight
starter products, their sixteen local product images, and 160 colour/size
variants (EU sizes 36–45, two pairs per size) in one transaction. The seed is
safe to rerun: it updates product and image details, creates missing variants,
and leaves existing variant inventory unchanged. Image URLs are stored under
`/api/uploads/products/`.

API foundation checks:

```text
GET /api/health         # liveness check
GET /api/health/ready   # database connectivity check
GET /api/auth/session   # current cookie session; returns null when signed out
GET /api/admin/session  # signed-in admin identity only
GET /api/products       # public active catalogue
GET /api/products/:slug # public active product detail
```

The catalogue list accepts optional `size`, `colour`, `minPriceSantim`, and
`maxPriceSantim` query parameters. Size and colour filters match an active
variant with available stock; prices are integer santim. Product detail
includes ordered images and only active, in-stock variants. Both public
catalogue responses omit inactive products and variants.

Catalogue management requires an admin session:

```text
GET   /api/products/admin # all products, including hidden products/variants
POST  /api/products       # create a product, optionally with images
PATCH /api/products/:id   # edit fields/images; set active=false to hide
GET   /api/variants       # list variants, optionally filtered by productId
POST  /api/variants       # create a variant
PATCH /api/variants/:id   # edit a variant; set active=false to hide
```

Product image input supports `url`, `alt`, optional `colour`, and `position`.
Variant sizes and product prices are supplied as positive integer EU sizes and
santim respectively. Stock updates are atomic and return `409 STOCK_RESERVED`
when the requested stock is below quantities currently reserved.

API modules handle HTTP routing, authentication, validation, and response
formatting. Database access and catalogue/stock business rules belong in
`src/services/`; route handlers should call service functions instead of
querying the database directly.

API requests accept credentialed browser requests only from `APP_URL`.
The browser must send cookies with `credentials: 'include'`.

Public sign-up always creates a `customer`; role changes sent through public
user-update endpoints are rejected. Promote an existing account to admin only
from a trusted operator shell after the account is registered:

```bash
bun run auth:promote-admin admin@example.com
```

The promotion command updates only an existing matching account and never
creates a user. Cart, order, payment verification, and admin-session routes
require a valid database-backed Better Auth session. Admin routes additionally
check the current role from that session.

This project was created using `bun init` in bun v1.4.5. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.
